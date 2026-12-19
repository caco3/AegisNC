// SPDX-License-Identifier: AGPL-3.0-or-later

import { createAppConfig } from '@nextcloud/vite-config'
import { execFileSync } from 'node:child_process'

/**
 * @nextcloud/vue shows "<app> <version>" in the settings window. @nextcloud/vite-config bakes in the
 * version of appinfo/info.xml, the 0.0.0 placeholder of the repository. The real version comes from
 * git (tools/version.sh), so the built files get that one.
 */
const version = execFileSync('tools/version.sh', { encoding: 'utf8' }).trim()
const appName = 'aegisnc'

export default createAppConfig({
	main: 'src/main.js',
}, {
	appName,
	inlineCSS: true,
	config: {
		build: {
			rollupOptions: {
				output: {
					// The same global variables as @nextcloud/vite-config sets, with the git version.
					intro: `const appName = ${JSON.stringify(appName)}; const appVersion = ${JSON.stringify(version)};`,
				},
			},
		},
	},
})
