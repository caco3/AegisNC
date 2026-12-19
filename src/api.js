// SPDX-License-Identifier: AGPL-3.0-or-later
import axios from '@nextcloud/axios'
import { generateUrl } from '@nextcloud/router'

async function call(method, path, data) {
	try {
		const response = await axios({ method, url: generateUrl('/apps/aegisnc' + path), data })
		return response.data
	} catch (e) {
		const error = new Error(e.response?.data?.error || e.message)
		error.status = e.response?.status || 0
		throw error
	}
}

export const api = {
	/** Settings and the newest vault file (no content). */
	status: () => call('get', '/api/status'),
	/** The newest vault file, still encrypted. */
	vault: () => call('get', '/api/vault'),
	detect: () => call('post', '/api/detect'),
	saveSettings: (settings) => call('post', '/api/settings', settings),
}
