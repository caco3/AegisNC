// SPDX-License-Identifier: AGPL-3.0-or-later
import { describe, expect, it } from 'vitest'
import { base32Decode, codeFor, digitsString, formatCode, hotpValue, motpString, secondsLeft, sharedPeriod, steamString, timerPeriod } from '../../src/otp.js'
import { hexToBytes } from '../../src/vault.js'

const ascii = (s) => new TextEncoder().encode(s)
const RFC_SECRET = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ' // "12345678901234567890"

describe('base32', () => {
	it('decodes with and without padding, case and spaces', () => {
		expect(base32Decode(RFC_SECRET)).toEqual(ascii('12345678901234567890'))
		expect(base32Decode('mzxw 6ytb oi======')).toEqual(ascii('foobar'))
	})
	it('rejects invalid characters', () => {
		expect(() => base32Decode('ABC1')).toThrow()
	})
})

describe('HOTP (RFC 4226 appendix D)', () => {
	const expected = ['755224', '287082', '359152', '969429', '338314', '254676', '287922', '162583', '399871', '520489']
	it.each(expected.map((code, counter) => [counter, code]))('counter %i -> %s', (counter, code) => {
		expect(digitsString(hotpValue(ascii('12345678901234567890'), 'SHA1', counter), 6)).toBe(code)
	})
})

describe('TOTP (RFC 6238 appendix B)', () => {
	const seeds = {
		SHA1: ascii('12345678901234567890'),
		SHA256: ascii('12345678901234567890123456789012'),
		SHA512: ascii('1234567890123456789012345678901234567890123456789012345678901234'),
	}
	const vectors = [
		[59, '94287082', '46119246', '90693936'],
		[1111111109, '07081804', '68084774', '25091201'],
		[1111111111, '14050471', '67062674', '99943326'],
		[1234567890, '89005924', '91819424', '93441116'],
		[2000000000, '69279037', '90698825', '38618901'],
		[20000000000, '65353130', '77737706', '47863826'],
	]
	it.each(vectors)('t=%i', (t, sha1, sha256, sha512) => {
		const counter = Math.floor(t / 30)
		expect(digitsString(hotpValue(seeds.SHA1, 'SHA1', counter), 8)).toBe(sha1)
		expect(digitsString(hotpValue(seeds.SHA256, 'SHA256', counter), 8)).toBe(sha256)
		expect(digitsString(hotpValue(seeds.SHA512, 'SHA512', counter), 8)).toBe(sha512)
	})
})

describe('Steam', () => {
	// Reference values computed independently in Python (HMAC-SHA1 + Aegis's OTP.toSteamString).
	it('encodes with the Steam alphabet', () => {
		const secret = ascii('12345678901234567890')
		expect(steamString(hotpValue(secret, 'SHA1', 1), 5)).toBe('PV9M4')
		expect(steamString(hotpValue(secret, 'SHA1', 37037036), 5)).toBe('PY4YB')
	})
})

describe('mOTP (Aegis MOTPTest vectors)', () => {
	const vectors = [
		[165892298, 'e7d8b6', '1234', 'e3152afee62599c8'],
		[123456789, '4ebfb2', '1234', 'e3152afee62599c8'],
		[1659540020, 'ced7b1', '9999', 'bbb1912bb5c515be'],
		[1659540022, 'ced7b1', '9999', 'bbb1912bb5c515be'],
		[1659539870, '1a14f8', '9999', 'bbb1912bb5c515be'],
		[1659539878, '1a14f8', '9999', 'bbb1912bb5c515be'],
	]
	it.each(vectors)('t=%i -> %s', (time, code, pin, secret) => {
		expect(motpString(hexToBytes(secret), pin, 10, 6, time)).toBe(code)
	})
})

describe('codeFor', () => {
	it('computes TOTP with the remaining time', () => {
		const entry = { type: 'totp', info: { secret: RFC_SECRET, algo: 'SHA1', digits: 8, period: 30 } }
		const result = codeFor(entry, 59_000)
		expect(result.code).toBe('94287082')
		expect(result.remaining).toBeCloseTo(1)
	})
	it('uses the stored counter for HOTP', () => {
		expect(codeFor({ type: 'hotp', info: { secret: RFC_SECRET, counter: 3 } }).code).toBe('969429')
	})
	it('reports unsupported types and broken secrets instead of throwing', () => {
		expect(codeFor({ type: 'yandex', info: { secret: RFC_SECRET } })).toEqual({ error: 'unsupported' })
		expect(codeFor({ type: 'totp', info: { secret: '!!!' } })).toEqual({ error: 'invalid' })
	})
})

describe('formatCode', () => {
	it('splits codes in two halves', () => {
		expect(formatCode('123456', 'totp')).toBe('123 456')
		expect(formatCode('12345678', 'totp')).toBe('1234 5678')
		expect(formatCode('PV9M4', 'steam')).toBe('PV9M4')
	})
})

describe('shared countdown wheel', () => {
	const totp = (period) => ({ type: 'totp', info: period ? { period } : {} })

	it('is the period most entries use', () => {
		expect(sharedPeriod([totp(30), totp(60), totp(30), totp(60), totp(60)])).toBe(60)
		expect(sharedPeriod([totp(), totp(30), { type: 'steam', info: {} }, totp(60)])).toBe(30)
	})

	it('ignores HOTP and unsupported entries; 30 when nothing has a timer', () => {
		expect(sharedPeriod([{ type: 'hotp', info: { counter: 1 } }, { type: 'yandex', info: {} }])).toBe(30)
		expect(sharedPeriod([])).toBe(30)
		expect(sharedPeriod([{ type: 'hotp', info: {} }, totp(20)])).toBe(20)
	})

	it('takes the shorter period on a tie', () => {
		expect(sharedPeriod([totp(60), totp(20), totp(60), totp(20)])).toBe(20)
	})

	it('knows each type\'s default rotation time', () => {
		expect(timerPeriod(totp())).toBe(30)
		expect(timerPeriod({ type: 'steam', info: {} })).toBe(30)
		expect(timerPeriod({ type: 'motp', info: {} })).toBe(10)
		expect(timerPeriod({ type: 'hotp', info: {} })).toBe(0)
	})

	it('counts the seconds until the next change', () => {
		expect(secondsLeft(30, 0)).toBe(30)
		expect(secondsLeft(30, 12_500)).toBeCloseTo(17.5)
		expect(secondsLeft(60, 59_000)).toBeCloseTo(1)
	})
})
