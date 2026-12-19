<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<template>
	<NcContent app-name="aegisnc">
		<NcAppNavigation v-if="unlocked" :aria-label="t('Groups')">
			<template #list>
				<NcAppNavigationItem :name="t('All entries')"
					:active="filter === 'all'"
					@click.prevent="filter = 'all'">
					<template #icon>
						<NcIconSvgWrapper :path="mdiShieldKeyOutline" />
					</template>
					<template #counter>
						<NcCounterBubble :count="entries.length" />
					</template>
				</NcAppNavigationItem>
				<NcAppNavigationItem v-if="favouriteCount"
					:name="t('Favourites')"
					:active="filter === 'favourites'"
					@click.prevent="filter = 'favourites'">
					<template #icon>
						<NcIconSvgWrapper :path="mdiStarOutline" />
					</template>
					<template #counter>
						<NcCounterBubble :count="favouriteCount" />
					</template>
				</NcAppNavigationItem>
				<template v-if="groups.length">
					<NcAppNavigationCaption :name="t('Groups')" />
					<NcAppNavigationItem v-for="group in groups"
						:key="group.id"
						:name="group.name"
						:active="filter === group.id"
						@click.prevent="filter = group.id">
						<template #icon>
							<NcIconSvgWrapper :path="mdiFolderOutline" />
						</template>
						<template #counter>
							<NcCounterBubble :count="groupCounts[group.id] || 0" />
						</template>
					</NcAppNavigationItem>
				</template>
			</template>
			<template #footer>
				<div class="nav-footer">
					<p v-if="status.file" class="nav-footer__file" :title="status.file.path">
						{{ t('Backup of {date}', { date: formatDateTime(backupTime) }) }}
					</p>
					<NcAppNavigationItem :name="t('Lock')" @click.prevent="lock()">
						<template #icon>
							<NcIconSvgWrapper :path="mdiLockOutline" />
						</template>
					</NcAppNavigationItem>
					<NcAppNavigationItem :name="t('Settings')" @click.prevent="settingsOpen = true">
						<template #icon>
							<NcIconSvgWrapper :path="mdiCogOutline" />
						</template>
					</NcAppNavigationItem>
				</div>
			</template>
		</NcAppNavigation>

		<NcAppContent :class="{ 'app-content--locked': !unlocked }">
			<!-- Loading -->
			<div v-if="phase === 'loading'" class="centre">
				<NcLoadingIcon :size="48" />
			</div>

			<!-- No vault file chosen, or it is gone -->
			<NcEmptyContent v-else-if="phase === 'setup'"
				:name="t('No Aegis vault found')"
				class="centre">
				<template #icon>
					<NcIconSvgWrapper :path="mdiShieldKeyOutline" />
				</template>
				<template #description>
					<p class="setup__text">
						{{ setupText }}
					</p>
					<p v-if="error" class="error">
						{{ error }}
					</p>
					<div class="setup__buttons">
						<NcButton variant="primary" :disabled="busy" @click="chooseVault">
							{{ t('Choose vault file') }}
						</NcButton>
					</div>
				</template>
			</NcEmptyContent>

			<!-- Locked -->
			<form v-else-if="phase === 'locked'" class="unlock centre" @submit.prevent="unlock">
				<NcIconSvgWrapper class="unlock__icon" :path="mdiLockOutline" :size="48" />
				<h2>{{ t('Unlock your Aegis vault') }}</h2>
				<p class="unlock__file" :title="status.file.path">
					{{ status.file.name }}<br>
					{{ t('Backup of {date}', { date: formatDateTime(backupTime) }) }}
				</p>
				<NcNoteCard v-if="encrypted === false" type="warning">
					{{ t('This export is not encrypted. Anyone with access to your files can read your secrets: use encrypted backups.') }}
				</NcNoteCard>
				<template v-if="encrypted !== false">
					<NcPasswordField ref="password"
						v-model="password"
						:label="t('Vault password')"
						:disabled="busy"
						:error="!!error"
						:helper-text="error"
						name="aegisnc-vault-password"
						autocomplete="off"
						:spellcheck="false" />
					<p class="unlock__hint">
						{{ t('If you set a separate backup password in Aegis, use that one.') }}
					</p>
				</template>
				<NcButton type="submit"
					variant="primary"
					wide
					:disabled="busy || !vault || (encrypted !== false && !password)">
					<template #icon>
						<NcLoadingIcon v-if="busy" :size="20" />
						<NcIconSvgWrapper v-else :path="mdiLockOpenVariantOutline" />
					</template>
					{{ busy ? t('Unlocking …') : t('Unlock') }}
				</NcButton>
				<NcProgressBar v-if="busy && progress < 1" :value="progress * 100" class="unlock__progress" />
				<NcButton variant="tertiary" class="unlock__settings" @click="settingsOpen = true">
					<template #icon>
						<NcIconSvgWrapper :path="mdiCogOutline" />
					</template>
					{{ t('Settings') }}
				</NcButton>
			</form>

			<!-- Error loading the vault file -->
			<NcEmptyContent v-else-if="phase === 'error'" :name="t('Could not load the vault')" class="centre">
				<template #icon>
					<NcIconSvgWrapper :path="mdiAlertCircleOutline" />
				</template>
				<template #description>
					<p>{{ error }}</p>
					<div class="setup__buttons">
						<NcButton @click="refresh(true)">
							{{ t('Try again') }}
						</NcButton>
						<NcButton @click="settingsOpen = true">
							{{ t('Settings') }}
						</NcButton>
					</div>
				</template>
			</NcEmptyContent>

			<!-- Unlocked -->
			<div v-else class="codes">
				<div class="codes__toolbar">
					<!-- One wheel for the rotation time most codes share, like in the Aegis app. -->
					<CountdownWheel v-if="hasTimers"
						class="codes__wheel"
						:period="wheelPeriod"
						:remaining="secondsLeft(wheelPeriod, now)"
						:size="32"
						:title="t('Codes change every {n} seconds', { n: wheelPeriod })" />
					<NcTextField ref="search"
						v-model="search"
						class="codes__search"
						:label="t('Search')"
						trailing-button-icon="close"
						:show-trailing-button="search !== ''"
						@trailing-button-click="search = ''"
						@keydown.enter="copyFirst" />
					<NcButton variant="tertiary"
						:aria-label="sortByName ? t('Sorted A–Z; sort like the Aegis app') : t('Sorted like the Aegis app; sort A–Z')"
						:title="sortByName ? t('Sorted A–Z; sort like the Aegis app') : t('Sorted like the Aegis app; sort A–Z')"
						:pressed="sortByName"
						class="codes__sort"
						@update:pressed="saveSettings({ sort: $event ? 'name' : 'aegis' })">
						<template #icon>
							<NcIconSvgWrapper :path="mdiSortAlphabeticalAscending" />
						</template>
					</NcButton>
					<NcButton variant="tertiary"
						:aria-label="t('Compact list')"
						:title="t('Compact list')"
						:pressed="compact"
						class="codes__compact"
						@update:pressed="saveSettings({ compact: $event })">
						<template #icon>
							<NcIconSvgWrapper :path="mdiViewHeadline" />
						</template>
					</NcButton>
				</div>
				<NcNoteCard v-if="encrypted === false" type="warning">
					{{ t('This export is not encrypted. Anyone with access to your files can read your secrets: use encrypted backups.') }}
				</NcNoteCard>
				<NcNoteCard v-if="notice" type="info">
					{{ notice }}
				</NcNoteCard>
				<ul v-if="visibleEntries.length" class="codes__grid" :class="{ 'codes__grid--compact': compact }">
					<EntryCard v-for="entry in visibleEntries"
						:key="entry.uuid"
						:entry="entry"
						:now="now"
						:hidden="reveal && revealed !== entry.uuid"
						:compact="compact"
						:shared-period="wheelPeriod"
						@copy="copy" />
				</ul>
				<NcEmptyContent v-else :name="search ? t('No matches') : t('No entries')">
					<template #icon>
						<NcIconSvgWrapper :path="mdiMagnify" />
					</template>
				</NcEmptyContent>
			</div>
		</NcAppContent>

		<SettingsDialog v-model:open="settingsOpen"
			:status="status"
			@choose-vault="chooseVault"
			@save="saveSettings" />
	</NcContent>
</template>

<script>
import { mdiAlertCircleOutline, mdiCogOutline, mdiFolderOutline, mdiLockOpenVariantOutline, mdiLockOutline, mdiMagnify, mdiShieldKeyOutline, mdiSortAlphabeticalAscending, mdiStarOutline, mdiViewHeadline } from '@mdi/js'
import { getFilePickerBuilder, showError, showSuccess } from '@nextcloud/dialogs'
import { markRaw } from 'vue'
import NcAppContent from '@nextcloud/vue/components/NcAppContent'
import NcAppNavigation from '@nextcloud/vue/components/NcAppNavigation'
import NcAppNavigationCaption from '@nextcloud/vue/components/NcAppNavigationCaption'
import NcAppNavigationItem from '@nextcloud/vue/components/NcAppNavigationItem'
import NcButton from '@nextcloud/vue/components/NcButton'
import NcContent from '@nextcloud/vue/components/NcContent'
import NcCounterBubble from '@nextcloud/vue/components/NcCounterBubble'
import NcEmptyContent from '@nextcloud/vue/components/NcEmptyContent'
import NcIconSvgWrapper from '@nextcloud/vue/components/NcIconSvgWrapper'
import NcLoadingIcon from '@nextcloud/vue/components/NcLoadingIcon'
import NcNoteCard from '@nextcloud/vue/components/NcNoteCard'
import NcPasswordField from '@nextcloud/vue/components/NcPasswordField'
import NcProgressBar from '@nextcloud/vue/components/NcProgressBar'
import NcTextField from '@nextcloud/vue/components/NcTextField'
import CountdownWheel from './components/CountdownWheel.vue'
import EntryCard from './components/EntryCard.vue'
import SettingsDialog from './components/SettingsDialog.vue'
import { api } from './api.js'
import { ClipboardClearer } from './clipboard.js'
import { clearCache, codeFor, secondsLeft, sharedPeriod, timerPeriod } from './otp.js'
import { chosenPath, copyText, formatDateTime, t } from './util.js'
import { isEncrypted, mayReplaceSilently, normalise, openDb, unlockMasterKey, VaultError } from './vault.js'

const POLL_MS = 30_000
const collator = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true })
const REVEAL_MS = 20_000

/** Time stamp Aegis put into the file name (phone time), else the file's modification time. */
function backupSeconds(file) {
	const m = /(\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})(\d{2})/.exec(file?.name || '')
	if (m) return new Date(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +m[6]).getTime() / 1000
	return file?.mtime || 0
}

export default {
	name: 'App',
	components: {
		CountdownWheel,
		EntryCard, NcAppContent, NcAppNavigation, NcAppNavigationCaption, NcAppNavigationItem, NcButton, NcContent,
		NcCounterBubble, NcEmptyContent, NcIconSvgWrapper, NcLoadingIcon, NcNoteCard, NcPasswordField, NcProgressBar,
		NcTextField, SettingsDialog,
	},
	setup() {
		return {
			t, formatDateTime, secondsLeft,
			mdiAlertCircleOutline, mdiCogOutline, mdiFolderOutline, mdiLockOpenVariantOutline, mdiLockOutline,
			mdiMagnify, mdiShieldKeyOutline, mdiSortAlphabeticalAscending, mdiStarOutline, mdiViewHeadline,
		}
	},
	data() {
		return {
			phase: 'loading', // loading | setup | locked | error | unlocked
			status: { settings: { folder: '', file: '', follow: true, autolock: 5, reveal: false, clearClipboard: true, sort: 'aegis', compact: false }, file: null },
			/** The encrypted vault file as last downloaded, and its etag. */
			vault: null,
			vaultEtag: '',
			/** Master key (non-extractable CryptoKey) and decrypted entries: memory only. */
			masterKey: null,
			entries: [],
			groups: [],
			password: '',
			busy: false,
			progress: 0,
			error: '',
			notice: '',
			filter: 'all',
			search: '',
			now: Date.now(),
			lastActivity: Date.now(),
			/** Raised on every lock; results of decryptions started before are dropped. */
			generation: 0,
			revealed: '',
			settingsOpen: false,
		}
	},
	computed: {
		/** Rotation time of the shared wheel: the one most entries use. */
		wheelPeriod() {
			return sharedPeriod(this.entries)
		},
		/** Whether any entry has the shared period (otherwise the wheel would count down for nothing). */
		hasTimers() {
			return this.entries.some((entry) => timerPeriod(entry) === this.wheelPeriod)
		},
		unlocked() {
			return this.phase === 'unlocked'
		},
		encrypted() {
			return this.vault ? isEncrypted(this.vault) : null
		},
		reveal() {
			return !!this.status.settings.reveal
		},
		sortByName() {
			return this.status.settings.sort === 'name'
		},
		compact() {
			return !!this.status.settings.compact
		},
		backupTime() {
			return backupSeconds(this.status.file)
		},
		favouriteCount() {
			return this.entries.filter((e) => e.favorite).length
		},
		groupCounts() {
			const counts = Object.create(null)
			for (const e of this.entries) for (const g of e.groups) counts[g] = (counts[g] || 0) + 1
			return counts
		},
		visibleEntries() {
			const q = this.search.trim().toLowerCase()
			return this.entries
				.filter((e) => this.filter === 'all'
					|| (this.filter === 'favourites' ? e.favorite : e.groups.includes(this.filter)))
				.filter((e) => !q || `${e.issuer} ${e.name} ${e.note}`.toLowerCase().includes(q))
				.sort((a, b) => (b.favorite - a.favorite)
					|| (this.sortByName && (collator.compare(a.issuer || a.name, b.issuer || b.name) || collator.compare(a.name, b.name)))
					|| (a.order - b.order))
		},
		setupText() {
			const s = this.status
			if (!s.settings.folder) {
				return t('Choose your Aegis vault file: a backup (aegis-backup-….json) or export that your phone saves into Nextcloud.')
			}
			return t('The vault file {path} is not there any more. Choose it again.', { path: chosenPath(s.settings) })
		},
	},
	watch: {
		'status.settings.clearClipboard': function(on) {
			if (!on) this.clipboard.cancel()
		},
		phase(phase) {
			if (phase === 'locked') this.$nextTick(() => this.$refs.password?.focus?.())
			if (phase === 'unlocked') this.$nextTick(() => this.$refs.search?.focus?.())
		},
	},
	created() {
		this.clipboard = new ClipboardClearer()
	},
	mounted() {
		this.refresh(true)
		this.tickTimer = setInterval(this.tick, 250)
		this.pollTimer = setInterval(() => this.refresh(false), POLL_MS)
		this.onActivity = (event) => {
			this.lastActivity = Date.now()
			if (event.type !== 'pointermove' && event.type !== 'wheel') this.clipboard.tryClear()
		}
		for (const ev of ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart', 'focus']) {
			window.addEventListener(ev, this.onActivity, { passive: true })
		}
		this.onCopyEvent = () => this.clipboard.onCopyEvent()
		document.addEventListener('copy', this.onCopyEvent)
		this.onVisible = () => {
			if (document.visibilityState === 'visible') {
				this.tick()
				this.refresh(false)
			}
		}
		document.addEventListener('visibilitychange', this.onVisible)
		// Leaving the page locks, so the back button (back-forward cache) cannot bring codes back.
		this.onPageHide = () => this.lock()
		this.onPageShow = (event) => {
			if (event.persisted) {
				this.lock()
				this.refresh(false)
			}
		}
		window.addEventListener('pagehide', this.onPageHide)
		window.addEventListener('pageshow', this.onPageShow)
	},
	beforeUnmount() {
		clearInterval(this.tickTimer)
		clearInterval(this.pollTimer)
		for (const ev of ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart', 'focus']) {
			window.removeEventListener(ev, this.onActivity)
		}
		document.removeEventListener('copy', this.onCopyEvent)
		this.clipboard.cancel()
		document.removeEventListener('visibilitychange', this.onVisible)
		window.removeEventListener('pagehide', this.onPageHide)
		window.removeEventListener('pageshow', this.onPageShow)
		this.lock()
	},
	methods: {
		tick() {
			this.now = Date.now()
			const minutes = this.status.settings.autolock
			const idle = minutes > 0 && this.now - this.lastActivity > minutes * 60_000
			if (idle && this.unlocked) {
				this.lock(t('Locked after {n} idle minutes.', { n: minutes }))
			} else if (idle && this.password && !this.busy) {
				this.password = ''
			}
		},

		/**
		 * Reads the status; downloads the vault file when it changed. While unlocked, a new
		 * backup is decrypted with the master key in memory, so no password is needed.
		 */
		async refresh(initial) {
			if (this.refreshing) return
			this.refreshing = true
			try {
				this.status = await api.status()
				const file = this.status.file
				if (!file) {
					this.forget()
					this.phase = 'setup'
					return
				}
				if (file.etag === this.vaultEtag && this.phase !== 'error' && this.phase !== 'setup') {
					return
				}
				const generation = this.generation
				const { vault, etag } = await api.vault()
				if (generation !== this.generation) return // locked meanwhile: try again at the next poll
				if (this.unlocked && this.vault && !mayReplaceSilently(this.vault, vault)) {
					this.vault = markRaw(vault)
					this.vaultEtag = etag
					this.lock(t('The newest backup is not encrypted. Unlock it again if you trust it.'))
					return
				}
				this.vault = markRaw(vault)
				this.vaultEtag = etag
				if (!this.unlocked) {
					this.phase = 'locked'
				} else if (this.masterKey || !isEncrypted(vault)) {
					try {
						if (await this.load(this.masterKey, generation)) {
							this.notice = t('Updated to the backup of {date}.', { date: formatDateTime(this.backupTime) })
						}
					} catch (e) {
						this.lock(e instanceof VaultError && e.code === 'masterKey'
							? t('A new backup arrived that was encrypted differently. Unlock it with its password.')
							: e.message)
					}
				} else {
					// An unencrypted vault was open and an encrypted one arrived: it needs the password.
					this.lock(t('A new backup arrived that was encrypted differently. Unlock it with its password.'))
				}
			} catch (e) {
				if (initial || this.phase !== 'unlocked') {
					this.error = e.message
					this.phase = 'error'
				}
			} finally {
				this.refreshing = false
			}
		},

		/** Decrypts this.vault; the result is dropped if the vault was locked in the meantime. */
		async load(masterKey, generation = this.generation) {
			const db = normalise(await openDb(this.vault, masterKey))
			if (generation !== this.generation) return false
			this.entries = markRaw(db.entries)
			this.groups = markRaw(db.groups)
			if (this.filter !== 'all' && this.filter !== 'favourites' && !db.groups.some((g) => g.id === this.filter)) {
				this.filter = 'all'
			}
			return true
		},

		async unlock() {
			if (this.busy || !this.vault) return
			this.busy = true
			this.error = ''
			this.progress = 0
			try {
				const generation = this.generation
				let key = null
				if (this.encrypted) {
					key = await unlockMasterKey(this.vault, this.password, (p) => {
						this.progress = p
					})
				}
				if (!(await this.load(key, generation))) return
				this.masterKey = key
				this.password = ''
				this.notice = ''
				this.lastActivity = Date.now()
				this.phase = 'unlocked'
			} catch (e) {
				if (e instanceof VaultError && e.code === 'wrongPassword') {
					this.error = t('Wrong password')
				} else if (e instanceof VaultError && e.code === 'insecure') {
					this.error = t('Your browser decrypts only on secure pages: open Nextcloud via https://.')
				} else {
					this.error = e.message
				}
			} finally {
				this.busy = false
			}
		},

		/** Drops everything secret: key, entries, decoded secrets. */
		forget() {
			this.generation++
			this.masterKey = null
			this.entries = []
			this.groups = []
			this.revealed = ''
			clearCache()
		},

		lock(reason = '') {
			this.forget()
			this.password = ''
			this.search = ''
			this.notice = ''
			this.error = reason
			this.phase = this.status.file ? 'locked' : 'setup'
		},

		async copy(entry, code) {
			if (this.reveal && this.revealed !== entry.uuid) {
				this.revealed = entry.uuid
				clearTimeout(this.revealTimer)
				this.revealTimer = setTimeout(() => {
					this.revealed = ''
				}, REVEAL_MS)
			}
			try {
				await copyText(code)
				if (this.status.settings.clearClipboard) this.clipboard.schedule()
				showSuccess(t('Code for {name} copied', { name: entry.issuer || entry.name }), { timeout: 2000 })
			} catch {
				showError(t('Could not copy the code'))
			}
		},

		copyFirst() {
			const entry = this.visibleEntries[0]
			if (!entry) return
			const otp = codeFor(entry, Date.now())
			if (otp.code) this.copy(entry, otp.code)
		},

		async chooseVault() {
			let path
			try {
				path = await getFilePickerBuilder(t('Your Aegis vault file'))
					.setMultiSelect(false)
					.allowDirectories(false)
					.setFilter((node) => node.type === 'folder' || /\.json$/i.test(node.basename))
					.startAt(this.status.settings.folder || '/')
					.setButtonFactory((nodes) => [{
						label: nodes.length ? t('Choose {name}', { name: nodes[0].displayname || nodes[0].basename }) : t('Choose vault file'),
						variant: 'primary',
						disabled: !nodes.length,
						callback: () => {},
					}])
					.build()
					.pick()
			} catch {
				return // closed
			}
			if (Array.isArray(path)) path = path[0]
			if (!path) return
			this.busy = true
			try {
				if (!(await this.saveSettings({ vault: path }))) return
				this.vault = null
				this.vaultEtag = ''
				this.lock()
				await this.refresh(true)
			} finally {
				this.busy = false
			}
		},

		async saveSettings(settings) {
			// Shown at once; the server's answer follows.
			const local = { ...settings }
			delete local.vault
			this.status = { ...this.status, settings: { ...this.status.settings, ...local } }
			try {
				this.status = await api.saveSettings(settings)
			} catch (e) {
				showError(e.message)
				return false
			}
			// Following newer backups (or not) can change which file is used.
			if ('follow' in settings) this.refresh(false)
			return true
		},
	},
}
</script>

<style scoped>
.centre {
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	min-height: 100%;
	padding: 24px;
	box-sizing: border-box;
}

.error {
	color: var(--color-error-text, var(--color-error));
}

.setup__text {
	max-width: 460px;
	margin: 0 auto 16px;
}

.setup__buttons {
	display: flex;
	justify-content: center;
	flex-wrap: wrap;
	gap: 8px;
	margin-top: 12px;
}

.unlock {
	gap: 12px;
	max-width: 360px;
	margin: 0 auto;
	text-align: center;
}

.unlock h2 {
	margin: 0;
}

.unlock__icon {
	color: var(--color-primary-element);
}

.unlock__file,
.unlock__hint {
	color: var(--color-text-maxcontrast);
	margin: 0;
}

.unlock__hint {
	font-size: .9em;
	align-self: stretch;
	text-align: start;
}

.unlock__progress {
	align-self: stretch;
}

.codes {
	padding: 8px 16px 24px 56px;
}

.codes__toolbar {
	display: flex;
	align-items: center;
	gap: 8px;
	margin: 4px 0 12px;
	max-width: 480px;
}

.codes__search {
	flex: 1;
}

.codes__wheel {
	margin-inline-end: 4px;
}

.codes__grid.codes__grid--compact {
	grid-template-columns: minmax(0, 720px);
	gap: 4px;
}

.codes__grid {
	display: grid;
	grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
	gap: 12px;
	padding: 0;
	margin: 0;
}

.nav-footer {
	padding: 4px 8px 8px;
}

.nav-footer__file {
	padding: 0 8px 4px;
	color: var(--color-text-maxcontrast);
	font-size: .9em;
}

@media (max-width: 1024px) {
	.codes {
		padding-left: 16px;
		padding-top: 52px;
	}
}
</style>
