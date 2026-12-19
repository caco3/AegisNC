// SPDX-License-Identifier: AGPL-3.0-or-later
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ClipboardClearer } from '../../src/clipboard.js'

describe('ClipboardClearer', () => {
	beforeEach(() => vi.useFakeTimers())
	afterEach(() => vi.useRealTimers())

	it('clears after the delay', async () => {
		const write = vi.fn(async () => {})
		const c = new ClipboardClearer({ write, delay: 30_000 })
		c.schedule()
		await vi.advanceTimersByTimeAsync(29_000)
		expect(write).not.toHaveBeenCalled()
		await vi.advanceTimersByTimeAsync(1_000)
		expect(write).toHaveBeenCalledTimes(1)
		expect(c.pending).toBe(false)
		expect(await c.tryClear()).toBe(false) // nothing due any more
	})

	it('a new copy restarts the delay', async () => {
		const write = vi.fn(async () => {})
		const c = new ClipboardClearer({ write, delay: 30_000 })
		c.schedule()
		await vi.advanceTimersByTimeAsync(20_000)
		c.schedule()
		await vi.advanceTimersByTimeAsync(20_000)
		expect(write).not.toHaveBeenCalled()
		await vi.advanceTimersByTimeAsync(10_000)
		expect(write).toHaveBeenCalledTimes(1)
	})

	it('retries at the next chance when the browser refuses (page not focused)', async () => {
		let allowed = false
		const write = vi.fn(async () => {
			if (!allowed) throw new Error('NotAllowedError')
		})
		const c = new ClipboardClearer({ write, delay: 1000 })
		c.schedule()
		await vi.advanceTimersByTimeAsync(1000)
		expect(c.pending).toBe(true)
		allowed = true
		expect(await c.tryClear()).toBe(true)
		expect(c.pending).toBe(false)
	})

	it('a copy of something else in the page cancels the clearing', async () => {
		const write = vi.fn(async () => {})
		const c = new ClipboardClearer({ write, delay: 1000 })
		c.schedule()
		c.onCopyEvent()
		await vi.advanceTimersByTimeAsync(5000)
		expect(write).not.toHaveBeenCalled()
	})

	it('cancel stops a due clearing', async () => {
		const write = vi.fn(async () => {
			throw new Error('NotAllowedError')
		})
		const c = new ClipboardClearer({ write, delay: 1000 })
		c.schedule()
		await vi.advanceTimersByTimeAsync(1000)
		c.cancel()
		expect(await c.tryClear()).toBe(false)
		expect(write).toHaveBeenCalledTimes(1)
	})
})
