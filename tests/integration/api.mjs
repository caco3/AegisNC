// SPDX-License-Identifier: AGPL-3.0-or-later
// API and security checks against the integration Nextcloud (tests/integration/run.sh):
// login, choosing the vault file (also in a share), following newer backups, raw vault bytes, paths, settings.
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

// mallory shares a folder holding an unencrypted vault with alice.
const share = await fetch(NC + '/ocs/v2.php/apps/files_sharing/api/v1/shares?format=json', {
	method: 'POST',
	headers: { Authorization: auth(MALLORY), 'OCS-APIRequest': 'true', 'Content-Type': 'application/x-www-form-urlencoded' },
	body: 'path=/Planted&shareType=0&shareWith=alice&permissions=1',
})
check(share.ok, 'mallory shares /Planted with alice (read only)', `HTTP ${share.status}`)

// Login (the CSRF check of browser sessions is in tests/ui/smoke.mjs).
check((await call(null, 'GET', '/api/status')).status === 401, 'API needs a login')
const fresh = await call(ALICE, 'GET', '/api/status')
const defaults = fresh.json?.settings
check(defaults?.clearClipboard === true && defaults?.follow === true && defaults?.sort === 'aegis' && defaults?.compact === false,
	'defaults: follow newer backups, clipboard clearing on, Aegis order, cards', JSON.stringify(defaults))

// Nothing is picked by itself: without a choice there is no vault, and the search is gone.
check(fresh.json?.file === null && (await call(ALICE, 'GET', '/api/vault')).status === 404, 'no vault until the user chooses one')
check((await call(ALICE, 'POST', '/api/detect')).status === 404, 'no automatic search any more')

// Choosing the older backup: with "follow", the newer one next to it is used.
const OLD = '/Vaults/Aegis/aegis-backup-20250101-090000.json'
const chosen = await call(ALICE, 'POST', '/api/settings', { vault: OLD })
check(chosen.json?.settings?.folder === '/Vaults/Aegis' && chosen.json?.settings?.file === 'aegis-backup-20250101-090000.json',
	'the chosen file is saved', JSON.stringify(chosen.json?.settings))
check(chosen.json?.file?.name === 'aegis-backup-20261218-120000.json', 'newer backup next to it is followed', chosen.json?.file?.name)
check((await call(ALICE, 'GET', '/api/status')).json?.settings?.file === 'aegis-backup-20250101-090000.json', 'the choice persists')

// The vault comes byte for byte, not cacheable, with the etag of the file in the status.
const vault = await call(ALICE, 'GET', '/api/vault')
const fixture = readFileSync(join(HERE, '../fixtures/aegis-backup-20261218-120000.json'), 'utf8')
check(vault.status === 200 && vault.text === fixture, 'vault served byte for byte')
check(vault.headers.get('cache-control') === 'no-store', 'vault response is not cacheable', vault.headers.get('cache-control'))
check(vault.headers.get('x-aegisnc-etag') === chosen.json?.file?.etag, 'vault etag matches the status')

// Without "follow", exactly the chosen file.
const pinned = await call(ALICE, 'POST', '/api/settings', { follow: false })
check(pinned.json?.file?.name === 'aegis-backup-20250101-090000.json', 'without following, exactly the chosen file', pinned.json?.file?.name)
const official = readFileSync(join(HERE, '../fixtures/aegis_encrypted.json'), 'utf8')
check((await call(ALICE, 'GET', '/api/vault')).text === official, 'and that file is served')
await call(ALICE, 'POST', '/api/settings', { follow: true })

// A vault in a folder someone shared can be chosen.
const shared = await call(ALICE, 'POST', '/api/settings', { vault: '/Planted/aegis-export-plain-99991231-235959.json' })
check(shared.status === 200 && shared.json?.file?.name === 'aegis-export-plain-99991231-235959.json', 'a shared vault can be chosen', shared.text.slice(0, 200))
check((await call(ALICE, 'GET', '/api/vault')).status === 200, 'and is served')

// Wrong choices change nothing.
const before = JSON.stringify((await call(ALICE, 'GET', '/api/status')).json?.settings)
check((await call(ALICE, 'POST', '/api/settings', { vault: '/Vaults/notes.json' })).status === 422, 'JSON files that are no vault are refused')
check((await call(ALICE, 'POST', '/api/settings', { vault: '/Vaults/Aegis' })).status === 404, 'folders are refused')
check((await call(ALICE, 'POST', '/api/settings', { vault: '/Vaults/../../etc/passwd' })).status === 400, 'parent-folder paths are refused')
check((await call(ALICE, 'POST', '/api/settings', { vault: '/does-not-exist.json' })).status === 404, 'missing files are refused')
check(JSON.stringify((await call(ALICE, 'GET', '/api/status')).json?.settings) === before, 'refused choices keep the previous one')

// Other settings.
await call(ALICE, 'POST', '/api/settings', { vault: '/Vaults/Aegis/aegis-backup-20261218-120000.json' })
const clamped = await call(ALICE, 'POST', '/api/settings', { autolock: 99999, reveal: false })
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
