// SPDX-License-Identifier: AGPL-3.0-or-later
// Browser test of AegisNC against a running Nextcloud with the app enabled and the demo vault
// (tools/make-demo-vault.py) in the user's files. Takes the README screenshots on the way.
//   NC_URL=http://localhost:8081 NC_USER=admin NC_PASS=... node tests/ui/smoke.mjs
import { mkdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import puppeteer from 'puppeteer-core'
import { codeFor } from '../../src/otp.js'
import { normalise } from '../../src/vault.js'

const HERE = dirname(fileURLToPath(import.meta.url))
const SHOTS = process.env.SHOTS || join(HERE, '../../docs/screenshots')
const NC = process.env.NC_URL || 'http://localhost:8081'
const USER = process.env.NC_USER || 'admin'
const PASS = process.env.NC_PASS
const VAULT_PASSWORD = 'Demo-Aegis-1'
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const demo = normalise(JSON.parse(readFileSync(join(HERE, '../fixtures/demo_plain.json'), 'utf8')))
let failures = 0
const check = (ok, what) => {
	console.log((ok ? 'ok   ' : 'FAIL ') + what)
	if (!ok) failures++
}

mkdirSync(SHOTS, { recursive: true })
const browser = await puppeteer.launch({
	executablePath: process.env.CHROME || '/usr/bin/google-chrome',
	headless: true,
	args: ['--no-first-run', '--lang=en-GB'],
	defaultViewport: { width: 1280, height: 800 },
})
const page = await browser.newPage()
page.setDefaultTimeout(60_000)
page.setDefaultNavigationTimeout(120_000)
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
// Console errors of this app only (the test VM has unrelated CSP noise); 412 = CSRF token refresh.
page.on('console', (m) => {
	const text = m.text()
	if (m.type() === 'error' && (/aegisnc/i.test(text) || /apps\/aegisnc\/js/.test(m.location()?.url || '')) && !text.includes('412') && !text.includes('ERR_NETWORK_CHANGED')) errors.push(text)
})

// Log in with basic auth once: Nextcloud then keeps a normal session cookie. Later requests go
// without the header, so CSRF tokens stay tied to that one session.
/**
 * Opens (or reloads) the app. Logs in with basic auth when Nextcloud shows its login page: the
 * test VM's login form cannot be driven headless. The header is removed again afterwards, so the
 * app's own requests use the session cookie and its CSRF token.
 */
async function openApp() {
	for (let attempt = 1; ; attempt++) {
		await page.goto(NC + '/index.php/apps/aegisnc/', { waitUntil: 'networkidle2' })
		if (await page.$('#aegisnc-app')) return
		if (attempt === 4) throw new Error('login failed')
		await page.setExtraHTTPHeaders({ Authorization: 'Basic ' + Buffer.from(`${USER}:${PASS}`).toString('base64') })
		await page.goto(NC + '/index.php/apps/aegisnc/', { waitUntil: 'networkidle2' })
		await page.setExtraHTTPHeaders({})
		await sleep(1000)
	}
}
await openApp()

/** Waits for a text on the page; on timeout saves failure.png and prints the page text. */
async function waitText(text, timeout = 30_000) {
	try {
		await page.waitForFunction((text) => document.body.innerText.includes(text), { timeout }, text)
	} catch (e) {
		await page.screenshot({ path: join(SHOTS, 'failure.png') })
		console.log('--- page text ---\n' + (await page.evaluate(() => document.body.innerText)).slice(0, 1500))
		console.log('--- errors ---\n' + errors.join('\n'))
		throw new Error(`"${text}" did not appear`, { cause: e })
	}
}

const api = (method, path, body) => page.evaluate(async (method, path, body) => {
	const tokenRes = await fetch(OC.generateUrl('/csrftoken'))
	const tokenText = await tokenRes.text()
	if (!tokenRes.ok || tokenText[0] !== '{') throw new Error(`csrftoken: HTTP ${tokenRes.status} ${tokenRes.url}: ${tokenText.slice(0, 120)}`)
	const { token } = JSON.parse(tokenText)
	const res = await fetch(OC.generateUrl('/apps/aegisnc' + path), {
		method, headers: { requesttoken: token, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined,
	})
	const text = await res.text()
	try {
		return JSON.parse(text)
	} catch {
		throw new Error(`${method} ${path}: HTTP ${res.status}: ${text.slice(0, 200)}`)
	}
}, method, path, body)

// Remove the newer backup a previous run uploaded (step 5).
await page.evaluate(async () => {
	const url = OC.linkToRemote('dav') + '/files/' + OC.getCurrentUser().uid + '/Vaults/Aegis/aegis-backup-20261219-080000.json'
	const { token } = await (await fetch(OC.generateUrl('/csrftoken'))).json()
	await fetch(url, { method: 'DELETE', headers: { requesttoken: token } })
})

// 1. No vault chosen: set-up screen, then the file picker.
await api('POST', '/api/settings', { vault: '', follow: true, autolock: 5, reveal: false, clearClipboard: true, sort: 'aegis', compact: false })

// 0. Changes need the CSRF token of the session.
const csrf = await page.evaluate(async () => (await fetch(OC.generateUrl('/apps/aegisnc/api/settings'), {
	method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"reveal":true}',
})).status)
check(csrf === 412, `POST without CSRF token is refused (HTTP ${csrf})`)
await openApp()
await waitText('No Aegis vault found', 10_000)
check(true, 'set-up screen while no vault file is chosen')
const clickButton = (text) => page.evaluate((text) => [...document.querySelectorAll('button')].find((b) => b.innerText.includes(text) && !b.disabled).click(), text)
/** Clicks the row of a file or folder in the file picker. */
async function pickerRow(name) {
	await page.waitForFunction((name) => [...document.querySelectorAll('.file-picker__files tbody tr')].some((r) => r.innerText.includes(name)), { timeout: 10_000 }, name)
	await page.evaluate((name) => [...document.querySelectorAll('.file-picker__files tbody tr')].find((r) => r.innerText.includes(name)).querySelector('td.row-name, td').click(), name)
	await sleep(700)
}
await clickButton('Choose vault file')
await pickerRow('Vaults')
await pickerRow('Aegis')
await pickerRow('aegis-backup-20261218-120000')
await clickButton('Choose aegis-backup-20261218-120000')
await page.waitForSelector('input[type="password"]:not([disabled])', { timeout: 10_000 })
check((await page.content()).includes('aegis-backup-20261218-120000.json'), 'vault file chosen in the file picker')

// 2. Wrong password, then the right one.
await page.type('input[type="password"]', 'wrong-password')
await page.keyboard.press('Enter')
await waitText('Wrong password', 30_000)
check(true, 'wrong password is rejected')
await page.screenshot({ path: join(SHOTS, 'unlock.png') })
await page.focus('input[type="password"]')
await page.keyboard.down('Control')
await page.keyboard.press('KeyA')
await page.keyboard.up('Control')
await page.keyboard.press('Backspace')
await page.type('input[type="password"]', VAULT_PASSWORD)
await page.keyboard.press('Enter')
await page.waitForSelector('.entry', { timeout: 30_000 })
const t0 = Date.now()
const cards = await page.$$eval('.entry', (els) => els.map((el) => ({
	issuer: el.querySelector('.entry__issuer')?.innerText.trim(),
	code: el.querySelector('.entry__code')?.innerText.replace(/\s/g, ''),
})))
check(cards.length === demo.entries.length, `${cards.length} entries shown`)
check(cards[0].issuer === 'Example Mail' && cards[1].issuer === 'Acme Cloud', 'favourites first')
let codesOk = true
for (const entry of demo.entries) {
	const card = cards.find((c) => c.issuer === entry.issuer)
	const expected = [codeFor(entry, t0).code, codeFor(entry, t0 - 1500).code]
	if (entry.type === 'yandex') continue
	if (!card || !expected.includes(card.code)) {
		codesOk = false
		console.log('  mismatch', entry.issuer, card?.code, expected)
	}
}
check(codesOk, 'every code matches the reference implementation')
check((await page.content()).includes('YANDEX codes are not supported'), 'unsupported type is labelled')
// One wheel for the 30 s period most entries share; only entries with another period get their own.
const wheels = await page.$$eval('.entry .wheel, .codes__toolbar .wheel', (els) => els.map((el) => ({
	toolbar: !!el.closest('.codes__toolbar'),
	owner: el.closest('.entry')?.querySelector('.entry__issuer')?.innerText.trim(),
	title: el.getAttribute('title'),
})))
const toolbarWheels = wheels.filter((w) => w.toolbar)
check(toolbarWheels.length === 1 && toolbarWheels[0].title === 'Codes change every 30 seconds', 'one shared wheel in the toolbar for 30 seconds')
const own = wheels.filter((w) => !w.toolbar).map((w) => `${w.owner}: ${w.title}`).sort()
const expectedOwn = demo.entries
	.filter((e) => ['totp', 'steam', 'motp'].includes(e.type) && (e.info.period || (e.type === 'motp' ? 10 : 30)) !== 30)
	.map((e) => `${e.issuer}: Changes every ${e.info.period} seconds`).sort()
check(expectedOwn.length > 0 && JSON.stringify(own) === JSON.stringify(expectedOwn), 'only entries with another period have their own wheel: ' + own.join(', '))
await sleep(500)
await page.mouse.move(0, 799)
await page.screenshot({ path: join(SHOTS, 'codes.png') })

// 3. Groups and search.
await page.evaluate(() => [...document.querySelectorAll('.app-navigation-entry')].find((a) => a.innerText.trim().startsWith('Work')).querySelector('a, button').click())
await sleep(300)
check((await page.$$('.entry')).length === 3, 'group "Work" shows 3 entries')
await page.evaluate(() => [...document.querySelectorAll('.app-navigation-entry')].find((a) => a.innerText.trim().startsWith('All entries')).querySelector('a, button').click())
await page.type('.codes__search input', 'bank')
await sleep(300)
const found = await page.$$eval('.entry__issuer', (els) => els.map((e) => e.innerText.trim()))
check(found.length === 1 && found[0] === 'Demo Bank', 'search filters')

// 4. Copy (clipboard permission granted for the origin).
await browser.defaultBrowserContext().overridePermissions(NC, ['clipboard-read', 'clipboard-write', 'clipboard-sanitized-write'])
await page.click('.entry__button')
await sleep(300)
const toast = await page.evaluate(() => document.body.innerText.includes('Code for Demo Bank copied'))
check(toast, 'click copies and confirms')
const readClipboard = () => page.evaluate(() => navigator.clipboard.readText())
const copied = await readClipboard()
check(/^\d{5,}$/.test(copied.replace(/\s/g, '')), 'code is in the clipboard')

// 5. A new backup is picked up while unlocked, without the password.
const newer = JSON.parse(readFileSync(join(HERE, '../fixtures/aegis-backup-20261218-120000.json'), 'utf8'))
await page.evaluate(async (body) => {
	const url = OC.linkToRemote('dav') + '/files/' + OC.getCurrentUser().uid + '/Vaults/Aegis/aegis-backup-20261219-080000.json'
	const { token } = await (await fetch(OC.generateUrl('/csrftoken'))).json()
	await fetch(url, { method: 'PUT', headers: { requesttoken: token }, body })
}, JSON.stringify(newer))
await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
await waitText('Updated to the backup of', 15_000)
check((await page.$$('input[type="password"]')).length === 0, 'new backup loaded while staying unlocked')

// 5b. Sort A–Z and compact list, kept after locking.
await page.click('.codes__search input')
await page.keyboard.down('Control')
await page.keyboard.press('a')
await page.keyboard.up('Control')
await page.keyboard.press('Backspace')
await page.click('.codes__sort')
await page.click('.codes__compact')
await sleep(500)
const sorted = await page.$$eval('.entry', (els) => els.map((e) => ({ name: e.querySelector('.entry__issuer').innerText.trim(), fav: !!e.querySelector('.entry__star') })))
const collator = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true })
const inOrder = sorted.every((e, i) => i === 0 || (sorted[i - 1].fav && !e.fav) || (sorted[i - 1].fav === e.fav && collator.compare(sorted[i - 1].name, e.name) <= 0))
check(inOrder && sorted.some((e) => e.fav), 'A–Z sorting keeps favourites first: ' + sorted.map((e) => e.name).join(', '))
check((await page.$$('.entry--compact')).length === sorted.length, 'compact list')
await page.screenshot({ path: join(SHOTS, 'compact.png') })

// 5c. The clipboard is emptied about 30 seconds after copying.
await sleep(31_000)
check((await readClipboard()) === '', 'clipboard cleared after 30 seconds')

// 6. Lock, then reveal mode.
await page.evaluate(() => [...document.querySelectorAll('.app-navigation-entry')].find((a) => a.innerText.trim() === 'Lock').querySelector('a, button').click())
await page.waitForSelector('input[type="password"]:not([disabled])', { timeout: 5000 })
check((await page.$$('.entry')).length === 0, 'lock removes the codes from the page')
await api('POST', '/api/settings', { reveal: true })
await openApp()
await page.waitForSelector('input[type="password"]:not([disabled])')
await page.type('input[type="password"]', VAULT_PASSWORD)
await page.keyboard.press('Enter')
await page.waitForSelector('.entry', { timeout: 30_000 })
check((await page.$$('.entry--compact')).length > 0 && (await page.$eval('.codes__sort', (b) => b.getAttribute('aria-pressed'))) === 'true', 'sort and compact list are remembered')
await api('POST', '/api/settings', { sort: 'aegis', compact: false })
await openApp()
await page.waitForSelector('input[type="password"]:not([disabled])')
await page.type('input[type="password"]', VAULT_PASSWORD)
await page.keyboard.press('Enter')
await page.waitForSelector('.entry', { timeout: 30_000 })
const hidden = await page.$$eval('.entry__code', (els) => els.filter((e) => e.innerText.includes('•')).length)
check(hidden >= 8, 'reveal mode hides codes')
await page.click('.entry__button')
await sleep(300)
check(!(await page.$eval('.entry__code', (e) => e.innerText)).includes('•'), 'click reveals one code')
await api('POST', '/api/settings', { reveal: false })

// 6b. Leaving the page and coming back (back button) shows the lock screen, not the codes.
await page.goto(NC + '/index.php/settings/user', { waitUntil: 'domcontentloaded' })
await page.goBack({ waitUntil: 'domcontentloaded' })
await page.waitForSelector('input[type="password"]:not([disabled])', { timeout: 30_000 })
check((await page.$$('.entry')).length === 0, 'back button after leaving the page shows the lock screen')

// 6c. Settings show the chosen file and the "follow" switch.
await page.waitForSelector('input[type="password"]:not([disabled])', { timeout: 30_000 })
await clickButton('Settings')
await waitText('Use newer Aegis backups in the same folder', 10_000)
check((await page.evaluate(() => document.body.innerText)).includes('/Vaults/Aegis/aegis-backup-20261218-120000.json'), 'settings show the chosen file')
await sleep(500)
await page.screenshot({ path: join(SHOTS, 'settings.png') })
await page.keyboard.press('Escape')

// 7. Phone layout.
await page.setViewport({ width: 390, height: 780, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
await openApp()
await page.waitForSelector('input[type="password"]:not([disabled])')
await page.type('input[type="password"]', VAULT_PASSWORD)
await page.keyboard.press('Enter')
await page.waitForSelector('.entry', { timeout: 30_000 })
await sleep(500)
await page.screenshot({ path: join(SHOTS, 'phone.png') })

check(errors.length === 0, 'no browser errors' + (errors.length ? ': ' + errors.join(' | ') : ''))
await browser.close()
console.log(failures ? `${failures} FAILED` : 'all passed')
process.exit(failures ? 1 : 0)
