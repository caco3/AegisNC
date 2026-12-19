// SPDX-License-Identifier: AGPL-3.0-or-later
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { codeFor } from '../../src/otp.js'
import { checkSlot, mayReplaceSilently, normalise, oldPasswordBytes, openDb, unlockMasterKey, VaultError } from '../../src/vault.js'

const FIXTURES = join(dirname(fileURLToPath(import.meta.url)), '../fixtures')
const load = (name) => JSON.parse(readFileSync(join(FIXTURES, name), 'utf8'))

// scrypt with N = 2^15 takes a moment in Node.
const SLOW = 30_000

describe('official Aegis test vault (app/src/test/resources/.../importers)', () => {
	it('decrypts with password "test" to the same contents as the plain export', async () => {
		const vault = load('aegis_encrypted.json')
		const key = await unlockMasterKey(vault, 'test')
		expect(await openDb(vault, key)).toEqual(load('aegis_plain.json').db)
	}, SLOW)

	it('rejects a wrong password', async () => {
		await expect(unlockMasterKey(load('aegis_encrypted.json'), 'wrong')).rejects.toMatchObject({ code: 'wrongPassword' })
	}, SLOW)

	it('opens the plain export without a key', async () => {
		const plain = load('aegis_plain.json')
		expect(await openDb(plain, null)).toEqual(plain.db)
	})
})

describe('demo vault (written by tools/make-demo-vault.py, db version 3)', () => {
	it('decrypts and normalises groups, favourites and icons', async () => {
		const vault = load('aegis-backup-20261218-120000.json')
		const key = await unlockMasterKey(vault, 'Demo-Aegis-1')
		const db = await openDb(vault, key)
		expect(db).toEqual(load('demo_plain.json'))

		const n = normalise(db)
		expect(n.groups.map((g) => g.name)).toEqual(['Games', 'Private', 'Work'])
		const mail = n.entries.find((e) => e.issuer === 'Example Mail')
		expect(mail.favorite).toBe(true)
		expect(mail.icon).toMatch(/^data:image\/svg\+xml;base64,/)
		expect(n.groups.find((g) => g.id === mail.groups[0]).name).toBe('Private')
		expect(codeFor(mail, 59_000).code).toBe('287082')
	}, SLOW)

	it('fails cleanly when the db was encrypted with another master key', async () => {
		const vault = load('aegis-backup-20261218-120000.json')
		const otherKey = await unlockMasterKey(load('aegis_encrypted.json'), 'test')
		await expect(openDb(vault, otherKey)).rejects.toBeInstanceOf(VaultError)
	}, SLOW)
})

describe('normalise', () => {
	it('turns db version 2 group names into groups', () => {
		const n = normalise({ version: 2, entries: [{ type: 'TOTP', name: 'a', issuer: 'x', group: 'Work', info: {} }, { type: 'totp', name: 'b', info: {} }] })
		expect(n.groups).toEqual([{ id: 'name:Work', name: 'Work' }])
		expect(n.entries[0].groups).toEqual(['name:Work'])
		expect(n.entries[0].type).toBe('totp')
		expect(n.entries[1].groups).toEqual([])
	})
	it('guesses the type of icons without a mime type and drops unknown ones', () => {
		const n = normalise({ entries: [{ icon: '/9j/abc' }, { icon: 'iVBORabc' }, { icon: 'x', icon_mime: 'text/html' }] })
		expect(n.entries.map((e) => e.icon)).toEqual(['data:image/jpeg;base64,/9j/abc', 'data:image/png;base64,iVBORabc', null])
	})
	it('rejects contents without entries', () => {
		expect(() => normalise({})).toThrow(VaultError)
	})
})

describe('oldPasswordBytes (Aegis issue #95)', () => {
	it('pads like Java\'s UTF-8 encoder buffer', () => {
		expect(Array.from(oldPasswordBytes('abcdefghij'))).toEqual([...'abcdefghij'].map((c) => c.charCodeAt(0)).concat([0]))
		expect(oldPasswordBytes('abc').length).toBe(3)
		expect(oldPasswordBytes('äöü').length).toBe(7)
	})
})

describe('hardening against planted vault files', () => {
	const base = () => load('aegis_encrypted.json')

	it('accepts the parameters Aegis uses', () => {
		expect(() => checkSlot({ n: 2 ** 15, r: 8, p: 1 })).not.toThrow()
	})
	it.each([
		[{ n: 2 ** 21, r: 1, p: 1 }],
		[{ n: 2 ** 20, r: 8, p: 1 }],
		[{ n: 2 ** 15, r: 8, p: 1000 }],
		[{ n: 30000, r: 8, p: 1 }],
		[{ n: '32768', r: 8, p: 1 }],
	])('rejects expensive or invalid scrypt parameters %o before deriving', async (params) => {
		expect(() => checkSlot(params)).toThrow(VaultError)
		const vault = base()
		Object.assign(vault.header.slots[0], params)
		const started = Date.now()
		await expect(unlockMasterKey(vault, 'test')).rejects.toMatchObject({ code: 'format' })
		expect(Date.now() - started).toBeLessThan(1000)
	})
	it('rejects too many password slots', async () => {
		const vault = base()
		vault.header.slots = Array(5).fill(vault.header.slots[0])
		await expect(unlockMasterKey(vault, 'test')).rejects.toMatchObject({ code: 'format' })
	})
	it('rejects short tags instead of treating them as a wrong password', async () => {
		const vault = base()
		vault.header.slots[0].key_params.tag = vault.header.slots[0].key_params.tag.slice(0, 8)
		await expect(unlockMasterKey(vault, 'test')).rejects.toMatchObject({ code: 'format' })
	}, SLOW)
	it('never replaces an open encrypted vault with an unencrypted one silently', () => {
		const encrypted = base()
		const plain = load('aegis_plain.json')
		expect(mayReplaceSilently(encrypted, encrypted)).toBe(true)
		expect(mayReplaceSilently(encrypted, plain)).toBe(false)
		expect(mayReplaceSilently(plain, plain)).toBe(true)
	})
	it('ignores inherited property names as hash algorithms', () => {
		expect(codeFor({ type: 'totp', info: { secret: 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ', algo: 'constructor', digits: 8 } }, 59_000).code).toBe('94287082')
	})
})
