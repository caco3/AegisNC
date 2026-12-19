#!/usr/bin/env python3
# SPDX-License-Identifier: AGPL-3.0-or-later
"""Writes an Aegis vault with invented entries, encrypted like Aegis does (docs/vault.md):
scrypt(password) wraps a random master key with AES-256-GCM, the master key encrypts the db.
This is an implementation independent of src/vault.js, so the tests check one against the other.

Usage: tools/make-demo-vault.py <out-dir> [password]   (needs python3-cryptography)
Writes demo_plain.json (db as JSON) and aegis-backup-20261218-120000.json (encrypted).
"""
import base64
import hashlib
import json
import os
import sys
import uuid

from cryptography.hazmat.primitives.ciphers.aead import AESGCM

out_dir = sys.argv[1]
password = sys.argv[2] if len(sys.argv) > 2 else 'Demo-Aegis-1'


def svg_icon(letter, colour):
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="{colour}"/>'
           f'<text x="32" y="44" font-family="sans-serif" font-size="34" text-anchor="middle" fill="#fff">{letter}</text></svg>')
    return base64.b64encode(svg.encode()).decode()


def rnd_secret(n=20):
    return base64.b32encode(os.urandom(n)).decode().rstrip('=')


work, private, games = (str(uuid.uuid4()) for _ in range(3))
groups = [{'uuid': work, 'name': 'Work'}, {'uuid': private, 'name': 'Private'}, {'uuid': games, 'name': 'Games'}]


def entry(type_, issuer, name, info, groups=(), favorite=False, note='', icon=None):
    e = {'type': type_, 'uuid': str(uuid.uuid4()), 'name': name, 'issuer': issuer, 'note': note,
         'favorite': favorite, 'icon': None, 'info': info, 'groups': list(groups)}
    if icon:
        e['icon'] = svg_icon(*icon)
        e['icon_mime'] = 'image/svg+xml'
        e['icon_hash'] = hashlib.sha256(base64.b64decode(e['icon'])).hexdigest()
    return e


def totp(secret=None, algo='SHA1', digits=6, period=30):
    return {'secret': secret or rnd_secret(), 'algo': algo, 'digits': digits, 'period': period}


entries = [
    # RFC 6238 test secret "12345678901234567890": the tests compare its code with known values.
    entry('totp', 'Example Mail', 'alice@example.org', totp('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ'), [private], True, icon=('M', '#c2410c')),
    entry('totp', 'Acme Cloud', 'alice', totp(), [work], True, note='Recovery codes are in the safe', icon=('A', '#1d4ed8')),
    entry('totp', 'Demo Bank', 'Alice Example', totp(algo='SHA256', digits=8), [private], icon=('B', '#15803d')),
    entry('totp', 'Code Forge', 'alice-dev', totp(algo='SHA512'), [work], icon=('C', '#7c3aed')),
    entry('totp', 'Intranet VPN', 'a.example', totp(period=60), [work]),
    entry('totp', 'Photo Share', 'alice.example', totp(), [private]),
    entry('steam', 'Steam', 'alice_plays', {'secret': rnd_secret(), 'algo': 'SHA1', 'digits': 5, 'period': 30}, [games]),
    entry('hotp', 'Old Hardware Token', 'serial 0042', {'secret': 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ', 'algo': 'SHA1', 'digits': 6, 'counter': 1}),
    entry('motp', 'Legacy Portal', 'alice', {'secret': '5UKWRDFQXKG3JXYD', 'algo': 'MD5', 'digits': 6, 'period': 10, 'pin': '1234'}),
    entry('yandex', 'Yandex', 'alice', {'secret': rnd_secret(16), 'algo': 'SHA256', 'digits': 8, 'period': 30, 'pin': '5678'}),
]
db = {'version': 3, 'entries': entries, 'groups': groups, 'icons_optimized': True}

master_key = AESGCM.generate_key(256)
salt = os.urandom(32)
n, r, p = 2 ** 15, 8, 1
derived = hashlib.scrypt(password.encode(), salt=salt, n=n, r=r, p=p, dklen=32, maxmem=2 ** 26)
slot_nonce = os.urandom(12)
wrapped = AESGCM(derived).encrypt(slot_nonce, master_key, None)
db_nonce = os.urandom(12)
sealed = AESGCM(master_key).encrypt(db_nonce, json.dumps(db).encode(), None)

vault = {
    'version': 1,
    'header': {
        'slots': [{
            'type': 1, 'uuid': str(uuid.uuid4()),
            'key': wrapped[:-16].hex(), 'key_params': {'nonce': slot_nonce.hex(), 'tag': wrapped[-16:].hex()},
            'n': n, 'r': r, 'p': p, 'salt': salt.hex(), 'repaired': True, 'is_backup': False,
        }],
        'params': {'nonce': db_nonce.hex(), 'tag': sealed[-16:].hex()},
    },
    'db': base64.b64encode(sealed[:-16]).decode(),
}

with open(os.path.join(out_dir, 'demo_plain.json'), 'w') as f:
    json.dump(db, f, indent=1)
with open(os.path.join(out_dir, 'aegis-backup-20261218-120000.json'), 'w') as f:
    json.dump(vault, f, indent=1)
print('written with password', password)
