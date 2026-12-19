// SPDX-License-Identifier: AGPL-3.0-or-later
import { getCanonicalLocale, translate } from '@nextcloud/l10n'

export const t = (text, vars) => translate('aegisnc', text, vars)

/** Path of the file the user chose, as stored in the settings. */
export function chosenPath(settings) {
	return settings.file ? `${settings.folder.replace(/\/$/, '')}/${settings.file}` : settings.folder
}

export function formatDateTime(seconds) {
	return seconds ? new Date(seconds * 1000).toLocaleString(getCanonicalLocale(), { dateStyle: 'medium', timeStyle: 'short' }) : ''
}

/** Copies text; falls back to a hidden text area where the Clipboard API is missing (plain http). */
export async function copyText(text) {
	if (navigator.clipboard && window.isSecureContext) {
		await navigator.clipboard.writeText(text)
		return
	}
	const area = document.createElement('textarea')
	area.value = text
	area.setAttribute('readonly', '')
	area.style.position = 'fixed'
	area.style.opacity = '0'
	document.body.appendChild(area)
	area.select()
	try {
		if (!document.execCommand('copy')) throw new Error('copy failed')
	} finally {
		area.remove()
	}
}
