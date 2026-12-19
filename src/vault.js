// SPDX-License-Identifier: AGPL-3.0-or-later
// Decrypts an Aegis Authenticator vault (format: Aegis docs/vault.md) in the browser.
// Password slot: scrypt(password) unwraps the master key with AES-256-GCM; the master key
// decrypts `db` with AES-256-GCM. Nothing here is stored or sent anywhere.
import { scryptAsync } from '@noble/hashes/scrypt.js'

export const SLOT_PASSWORD = 1

export class VaultError extends Error {
	/** @param {'format'|'noPasswordSlot'|'wrongPassword'|'masterKey'|'version'|'insecure'} code */
	constructor(code, message) {
		super(message || code)
		this.code = code
	}
}

const utf8 = new TextEncoder()

export function hexToBytes(hex) {
	if (typeof hex !== 'string' || hex.length % 2 || /[^0-9a-f]/i.test(hex)) {
		throw new VaultError('format', 'Invalid hex value in the vault')
	}
	const out = new Uint8Array(hex.length / 2)
	for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.substr(i * 2, 2), 16)
	return out
}

export function base64ToBytes(b64) {
	const bin = atob(b64.replace(/\s+/g, ''))
	const out = new Uint8Array(bin.length)
	for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
	return out
}

function concat(a, b) {
	const out = new Uint8Array(a.length + b.length)
	out.set(a)
	out.set(b, a.length)
	return out
}

export const isEncrypted = (vault) => typeof vault?.db === 'string'

export function checkVault(vault) {
	if (!vault || typeof vault !== 'object' || !('db' in vault)) {
		throw new VaultError('format', 'Not an Aegis vault')
	}
	if (vault.version !== 1) {
		throw new VaultError('version', `Unsupported vault version ${vault.version}`)
	}
}

/**
 * Password bytes as Aegis's deprecated CryptoUtils.toBytesOld produced them for slots not
 * yet "repaired" (Aegis issue #95): Java's UTF-8 encoder output buffer including its unused
 * zero-filled capacity (initial size length * 1.1, grown to 2n + 1 when full).
 */
export function oldPasswordBytes(password) {
	const bytes = utf8.encode(password)
	let n = Math.floor(password.length * 1.1)
	while (bytes.length > n) n = 2 * n + 1
	const out = new Uint8Array(n)
	out.set(bytes)
	return out
}

/**
 * Limits for the scrypt parameters taken from the file: a planted vault must not be able to
 * freeze the tab or exhaust memory. Aegis uses N = 2^15, r = 8, p = 1 (32 MiB).
 */
export const SCRYPT_LIMITS = { maxN: 2 ** 20, maxR: 16, maxP: 4, maxMem: 2 ** 28, maxSlots: 4 }

export function checkSlot(slot) {
	const { n, r, p } = slot
	const ok = Number.isInteger(n) && n >= 2 && (n & (n - 1)) === 0 && n <= SCRYPT_LIMITS.maxN
		&& Number.isInteger(r) && r >= 1 && r <= SCRYPT_LIMITS.maxR
		&& Number.isInteger(p) && p >= 1 && p <= SCRYPT_LIMITS.maxP
		&& 128 * n * r <= SCRYPT_LIMITS.maxMem
	if (!ok) {
		throw new VaultError('format', `Unsupported key derivation parameters (N=${n}, r=${r}, p=${p})`)
	}
}

async function aesGcmDecrypt(key, nonce, ciphertext, tag) {
	if (nonce.length !== 12 || tag.length !== 16) {
		throw new VaultError('format', 'Invalid nonce or tag length')
	}
	const cryptoKey = key instanceof CryptoKey ? key : await crypto.subtle.importKey('raw', key, 'AES-GCM', false, ['decrypt'])
	return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: nonce, tagLength: 128 }, cryptoKey, concat(ciphertext, tag)))
}

/**
 * Unwraps the master key with the password. Returns a non-extractable CryptoKey.
 *
 * @param {object} vault the parsed vault file
 * @param {string} password
 * @param {(fraction: number) => void} [onProgress] scrypt progress, 0..1
 */
export async function unlockMasterKey(vault, password, onProgress) {
	checkVault(vault)
	if (!globalThis.crypto?.subtle) {
		throw new VaultError('insecure', 'The browser allows decryption only on https:// pages')
	}
	const slots = (vault.header?.slots || []).filter((s) => s && s.type === SLOT_PASSWORD)
	if (!slots.length) {
		throw new VaultError('noPasswordSlot', 'The vault has no password slot')
	}
	if (slots.length > SCRYPT_LIMITS.maxSlots) {
		throw new VaultError('format', 'Too many password slots')
	}
	slots.forEach(checkSlot)
	for (const slot of slots) {
		const candidates = [utf8.encode(password)]
		if (slot.repaired === false) candidates.push(oldPasswordBytes(password))
		try {
			for (const passwordBytes of candidates) {
				const derived = await scryptAsync(passwordBytes, hexToBytes(slot.salt), {
					N: slot.n, r: slot.r, p: slot.p, dkLen: 32, maxmem: SCRYPT_LIMITS.maxMem + 2 ** 20, onProgress,
				})
				let raw
				try {
					raw = await aesGcmDecrypt(derived, hexToBytes(slot.key_params.nonce), hexToBytes(slot.key), hexToBytes(slot.key_params.tag))
				} catch (e) {
					if (e instanceof VaultError) throw e
					continue
				} finally {
					derived.fill(0)
				}
				const key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt'])
				raw.fill(0)
				return key
			}
		} finally {
			for (const bytes of candidates) bytes.fill(0)
		}
	}
	throw new VaultError('wrongPassword', 'Wrong password')
}

/** Decrypts (or, for a plain export, just returns) the vault contents. */
export async function openDb(vault, masterKey) {
	checkVault(vault)
	if (!isEncrypted(vault)) {
		return vault.db
	}
	const params = vault.header?.params
	let plain
	try {
		plain = await aesGcmDecrypt(masterKey, hexToBytes(params.nonce), base64ToBytes(vault.db), hexToBytes(params.tag))
	} catch (e) {
		if (e instanceof VaultError) throw e
		throw new VaultError('masterKey', 'The vault was encrypted with another key')
	}
	return JSON.parse(new TextDecoder().decode(plain))
}

/**
 * Whether a newly arrived vault may replace the open one without asking for the password:
 * only an encrypted vault (opened with the key in memory). An unencrypted file arriving while an
 * encrypted vault is open is a downgrade and could be planted.
 */
export const mayReplaceSilently = (openVault, newVault) => !isEncrypted(openVault) || isEncrypted(newVault)

function iconUrl(entry) {
	if (!entry.icon || typeof entry.icon !== 'string') return null
	let mime = entry.icon_mime
	if (!mime) {
		if (entry.icon.startsWith('/9j/')) mime = 'image/jpeg'
		else if (entry.icon.startsWith('PHN2') || entry.icon.startsWith('PD94')) mime = 'image/svg+xml'
		else mime = 'image/png'
	}
	if (!/^image\/(png|jpeg|svg\+xml|webp|gif)$/.test(mime)) return null
	return `data:${mime};base64,${entry.icon}`
}

/**
 * Turns vault contents of any db version (1: no groups, 2: `group` name per entry,
 * 3: `groups` list + group uuids per entry) into one shape for the UI.
 */
export function normalise(db) {
	if (!db || !Array.isArray(db.entries)) {
		throw new VaultError('format', 'The vault contents are not valid')
	}
	const groups = []
	const groupIds = new Set()
	for (const g of db.groups || []) {
		if (g?.uuid && !groupIds.has(g.uuid)) {
			groups.push({ id: g.uuid, name: g.name || '' })
			groupIds.add(g.uuid)
		}
	}
	const entries = db.entries.map((e, index) => {
		let entryGroups = Array.isArray(e.groups) ? e.groups.filter((id) => groupIds.has(id)) : []
		if (typeof e.group === 'string' && e.group !== '') {
			const id = 'name:' + e.group
			if (!groupIds.has(id)) {
				groups.push({ id, name: e.group })
				groupIds.add(id)
			}
			entryGroups = [id]
		}
		return {
			uuid: e.uuid || String(index),
			type: String(e.type || '').toLowerCase(),
			name: e.name || '',
			issuer: e.issuer || '',
			note: e.note || '',
			favorite: !!e.favorite,
			icon: iconUrl(e),
			groups: entryGroups,
			info: e.info || {},
			order: index,
		}
	})
	groups.sort((a, b) => a.name.localeCompare(b.name))
	return { version: db.version, groups, entries }
}
