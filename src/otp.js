// SPDX-License-Identifier: AGPL-3.0-or-later
// One-time codes as Aegis computes them (crypto/otp/HOTP, TOTP, OTP.toSteamString, MOTP).
import { hmac } from '@noble/hashes/hmac.js'
import { md5, sha1 } from '@noble/hashes/legacy.js'
import { sha256, sha512 } from '@noble/hashes/sha2.js'
import { bytesToHex } from '@noble/hashes/utils.js'

const HASHES = { SHA1: sha1, SHA256: sha256, SHA512: sha512 }
const STEAM_ALPHABET = '23456789BCDFGHJKMNPQRTVWXY'
const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'

export const SUPPORTED_TYPES = ['totp', 'hotp', 'steam', 'motp']

export function base32Decode(input) {
	const clean = String(input).toUpperCase().replace(/[\s=-]/g, '')
	const out = []
	let bits = 0
	let value = 0
	for (const ch of clean) {
		const v = BASE32.indexOf(ch)
		if (v < 0) throw new Error('Invalid secret')
		value = (value << 5) | v
		bits += 5
		if (bits >= 8) {
			out.push((value >>> (bits - 8)) & 0xff)
			bits -= 8
		}
	}
	return new Uint8Array(out)
}

/** RFC 4226 dynamic truncation: a 31-bit integer. */
export function hotpValue(secret, algo, counter) {
	const name = String(algo || 'SHA1').toUpperCase()
	const hash = Object.hasOwn(HASHES, name) ? HASHES[name] : sha1
	const msg = new Uint8Array(8)
	new DataView(msg.buffer).setBigUint64(0, BigInt(counter))
	const mac = hmac(hash, secret, msg)
	const offset = mac[mac.length - 1] & 0xf
	return ((mac[offset] & 0x7f) << 24) | (mac[offset + 1] << 16) | (mac[offset + 2] << 8) | mac[offset + 3]
}

export function digitsString(value, digits) {
	return String(value % 10 ** digits).padStart(digits, '0')
}

export function steamString(value, digits = 5) {
	let code = value
	let out = ''
	for (let i = 0; i < digits; i++) {
		out += STEAM_ALPHABET[code % STEAM_ALPHABET.length]
		code = Math.floor(code / STEAM_ALPHABET.length)
	}
	return out
}

export function motpString(secret, pin, period, digits, seconds) {
	const counter = Math.floor(seconds / period)
	const digest = md5(new TextEncoder().encode(`${counter}${bytesToHex(secret)}${pin}`))
	return bytesToHex(digest).substring(0, digits)
}

const secretCache = new Map()
function secretOf(info) {
	let secret = secretCache.get(info.secret)
	if (!secret) {
		secret = base32Decode(info.secret)
		secretCache.set(info.secret, secret)
	}
	return secret
}

/** Forgets decoded secrets (on lock). */
export function clearCache() {
	for (const s of secretCache.values()) s.fill(0)
	secretCache.clear()
}

/**
 * The current code of an entry.
 *
 * @return {{ code: string, period: number, remaining: number } | { error: string }}
 *   remaining = seconds until the code changes (0 for HOTP, which changes only when used)
 */
export function codeFor(entry, nowMs = Date.now()) {
	const info = entry.info || {}
	const seconds = Math.floor(nowMs / 1000)
	try {
		switch (entry.type) {
			case 'totp':
			case 'steam': {
				const period = info.period || 30
				const value = hotpValue(secretOf(info), info.algo, Math.floor(seconds / period))
				const code = entry.type === 'steam' ? steamString(value, info.digits || 5) : digitsString(value, info.digits || 6)
				return { code, period, remaining: period - (nowMs / 1000) % period }
			}
			case 'hotp':
				return { code: digitsString(hotpValue(secretOf(info), info.algo, info.counter || 0), info.digits || 6), period: 0, remaining: 0 }
			case 'motp': {
				const period = info.period || 10
				return { code: motpString(secretOf(info), info.pin || '', period, info.digits || 6, seconds), period, remaining: period - (nowMs / 1000) % period }
			}
			default:
				return { error: 'unsupported' }
		}
	} catch {
		return { error: 'invalid' }
	}
}

/** "123456" -> "123 456", "12345678" -> "1234 5678"; Steam codes stay as they are. */
export function formatCode(code, type) {
	if (type === 'steam' || code.length < 6) return code
	const half = Math.ceil(code.length / 2)
	return code.slice(0, half) + ' ' + code.slice(half)
}

/**
 * The rotation time most entries share (normally 30 s): one wheel for these, like in the Aegis app.
 * Entries with another period get their own wheel. HOTP has none. On a tie the shorter period wins.
 *
 * @param {Array<{type: string, info?: {period?: number}}>} entries
 * @return {number} seconds; 30 when no entry has a timer
 */
export function sharedPeriod(entries) {
	const counts = new Map()
	for (const entry of entries) {
		const period = timerPeriod(entry)
		if (period) counts.set(period, (counts.get(period) || 0) + 1)
	}
	let best = 30
	let bestCount = 0
	for (const [period, count] of counts) {
		if (count > bestCount || (count === bestCount && period < best)) {
			best = period
			bestCount = count
		}
	}
	return best
}

/** Rotation time of an entry in seconds, 0 for entries without a timer (HOTP, unsupported types). */
export function timerPeriod(entry) {
	const info = entry.info || {}
	switch (entry.type) {
		case 'totp':
		case 'steam': return info.period || 30
		case 'motp': return info.period || 10
		default: return 0
	}
}

/** Seconds until a code with this period changes. */
export function secondsLeft(period, nowMs) {
	return period - (nowMs / 1000) % period
}
