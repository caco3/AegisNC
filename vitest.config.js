// SPDX-License-Identifier: AGPL-3.0-or-later
import { defineConfig } from 'vitest/config'

export default defineConfig({
	test: {
		// The crypto code needs WebCrypto (crypto.subtle), which Node provides.
		environment: 'node',
		include: ['tests/js/**/*.test.js'],
	},
})
