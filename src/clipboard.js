// SPDX-License-Identifier: AGPL-3.0-or-later
import { copyText } from './util.js'

export const CLEAR_AFTER_MS = 30_000

/**
 * Empties the clipboard some time after a code was copied. Browsers only let a page write the
 * clipboard while it has the focus (Firefox and Safari: right after a click or key press), so if
 * the user is in another window at that moment, the clipboard is emptied as soon as they come back.
 * A later copy inside the page (of anything else) cancels the clearing.
 */
export class ClipboardClearer {
	constructor({ write = (text) => copyText(text), delay = CLEAR_AFTER_MS } = {}) {
		this.write = write
		this.delay = delay
		this.timer = null
		this.pending = false
		this.writing = false
	}

	/** Call after a code was copied. */
	schedule() {
		this.cancel()
		this.timer = setTimeout(() => {
			this.timer = null
			this.pending = true
			this.tryClear()
		}, this.delay)
	}

	cancel() {
		clearTimeout(this.timer)
		this.timer = null
		this.pending = false
	}

	/** Clears now if a clearing is due; call on focus, clicks and key presses. Resolves to true once cleared. */
	async tryClear() {
		if (!this.pending || this.writing) return false
		this.writing = true
		try {
			// An empty string clears with the Clipboard API; the fallback cannot copy nothing.
			await this.write(globalThis.navigator?.clipboard && globalThis.isSecureContext ? '' : ' ')
			this.pending = false
			return true
		} catch {
			return false // not allowed right now: try again at the next chance
		} finally {
			this.writing = false
		}
	}

	/** A copy event inside the page that was not ours: the user copied something else. */
	onCopyEvent() {
		if (!this.writing) this.cancel()
	}
}
