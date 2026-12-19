// SPDX-License-Identifier: AGPL-3.0-or-later
import axios from '@nextcloud/axios'
import { generateUrl } from '@nextcloud/router'

async function call(method, path, data, full = false) {
	try {
		const response = await axios({ method, url: generateUrl('/apps/aegisnc' + path), data })
		return full ? response : response.data
	} catch (e) {
		const error = new Error(e.response?.data?.error || e.message)
		error.status = e.response?.status || 0
		throw error
	}
}

export const api = {
	/** Settings and the newest vault file (no content). */
	status: () => call('get', '/api/status'),
	/** The newest vault file as stored (still encrypted), with its etag. */
	vault: async () => {
		const response = await call('get', '/api/vault', undefined, true)
		return { vault: response.data, etag: response.headers['x-aegisnc-etag'] || '' }
	},
	detect: () => call('post', '/api/detect'),
	saveSettings: (settings) => call('post', '/api/settings', settings),
}
