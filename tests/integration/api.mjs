// SPDX-License-Identifier: AGPL-3.0-or-later
// API and security checks against the integration Nextcloud (tests/integration/run.sh):
// login and CSRF protection, only own files, planted files in shares, raw vault bytes, paths.
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const NC = process.env.NC_URL || `http://localhost:${process.env.AEGISNC_IT_PORT || 8091}`
const APP = NC + '/index.php/apps/aegisnc'
const ALICE = ['alice', 'Test-alice-2026']
const MALLORY = ['mallory', 'Test-mallory-2026']
let failures = 0
const check = (ok, what, detail = '') => {
	console.log((ok ? 'ok   ' : 'FAIL ') + what + (ok || !detail ? '' : ` (${detail})`))
	if (!ok) failures++
}
const auth = ([u, p]) => 'Basic ' + Buffer.from(`${u}:${p}`).toString('base64')

/** Basic auth + OCS-APIRequest: how API clients call Nextcloud (passes the CSRF check). */
async function call(user, method, path, body) {
	const headers = { 'OCS-APIRequest': 'true' }
	if (user) headers.Authorization = auth(user)
	if (body) headers['Content-Type'] = 'application/json'
	const res = await fetch(APP + path, { method, headers, body: body ? JSON.stringify(body) : undefined, redirect: 'manual' })
	const text = await res.text()
	let json = null
	try {
		json = JSON.parse(text)
	} catch {
		// not JSON: callers check the status and text
	}
	return { status: res.status, headers: res.headers, text, json }
}

// mallory shares a folder with an unencrypted "vault" named far in the future with alice.
const share = await fetch(NC + '/ocs/v2.php/apps/files_sharing/api/v1/shares?format=json', {
	method: 'POST',
	headers: { Authorization: auth(MALLORY), 'OCS-APIRequest': 'true', 'Content-Type': 'application/x-www-form-urlencoded' },
	body: 'path=/Planted&shareType=0&shareWith=alice&permissions=31',
})
check(share.ok, 'mallory shares /Planted with alice', `HTTP ${share.status}`)

// Login (the CSRF check of browser sessions is in tests/ui/smoke.mjs).
check((await call(null, 'GET', '/api/status')).status === 401, 'API needs a login')
const defaults = (await call(ALICE, 'GET', '/api/status')).json?.settings
check(defaults?.clearClipboard === true && defaults?.sort === 'aegis' && defaults?.compact === false,
	'defaults: clipboard clearing on, Aegis order, cards', JSON.stringify(defaults))

// "Search my files" finds alice's own newest backup, not mallory's planted file.
const detected = await call(ALICE, 'POST', '/api/detect')
check(detected.json?.settings?.folder === '/Vaults/Aegis', 'search picks alice\'s own folder', detected.text.slice(0, 200))
check(detected.json?.file?.name === 'aegis-backup-20261218-120000.json', 'newest own backup chosen, planted one ignored', detected.json?.file?.name)

// The vault comes byte for byte, not cacheable, with the etag of the file in the status.
const vault = await call(ALICE, 'GET', '/api/vault')
const fixture = readFileSync(join(HERE, '../fixtures/aegis-backup-20261218-120000.json'), 'utf8')
check(vault.status === 200 && vault.text === fixture, 'vault served byte for byte')
check(vault.headers.get('cache-control') === 'no-store', 'vault response is not cacheable', vault.headers.get('cache-control'))
check(vault.headers.get('x-aegisnc-etag') === detected.json?.file?.etag, 'vault etag matches the status')

// Choosing the shared folder by hand: nothing there counts.
const shared = await call(ALICE, 'POST', '/api/settings', { folder: '/Planted' })
check(shared.status === 200 && shared.json?.file === null, 'files in a folder shared by others are ignored', shared.text.slice(0, 200))
check((await call(ALICE, 'GET', '/api/vault')).status === 404, 'no vault served from the shared folder')

// Paths and settings.
check((await call(ALICE, 'POST', '/api/settings', { folder: '/Vaults/../../' })).status === 400, 'parent-folder paths are refused')
check((await call(ALICE, 'POST', '/api/settings', { folder: '/does-not-exist' })).status === 404, 'missing folders are refused')
const clamped = await call(ALICE, 'POST', '/api/settings', { folder: '/Vaults/Aegis', autolock: 99999, reveal: false })
check(clamped.json?.settings?.autolock === 240, 'idle time is limited to 240 minutes', clamped.json?.settings?.autolock)
await call(ALICE, 'POST', '/api/settings', { autolock: 5 })
const view = await call(ALICE, 'POST', '/api/settings', { sort: 'name', compact: true, clearClipboard: false })
check(view.json?.settings?.sort === 'name' && view.json?.settings?.compact === true && view.json?.settings?.clearClipboard === false,
	'sort, compact list and clipboard setting are saved', JSON.stringify(view.json?.settings))
const bogus = await call(ALICE, 'POST', '/api/settings', { sort: '<script>' })
check(bogus.json?.settings?.sort === 'aegis', 'unknown sort orders fall back to the Aegis order')
await call(ALICE, 'POST', '/api/settings', { sort: 'aegis', compact: false, clearClipboard: true })

// Settings are per user: mallory sees nothing of alice's.
const mallory = await call(MALLORY, 'GET', '/api/status')
check(mallory.json?.settings?.folder === '' && mallory.json?.file === null, 'settings and vault are per user', mallory.text.slice(0, 200))

console.log(failures ? `${failures} FAILED` : 'all passed')
process.exit(failures ? 1 : 0)
