<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<template>
	<NcAppSettingsDialog :open="open"
		:name="t('AegisNC settings')"
		show-navigation
		no-version
		@update:open="$emit('update:open', $event)">
		<NcAppSettingsSection id="aegisnc-vault" :name="t('Vault')">
			<p class="settings__hint">
				{{ t('Let Aegis back up automatically into a folder that syncs to Nextcloud, and choose one of its backup files here. Newer backups in that folder are then used automatically, unless you turn that off below.') }}
			</p>
			<p class="settings__folder">
				<NcIconSvgWrapper :path="mdiFileKeyOutline" :size="20" />
				<span>{{ status.settings.folder ? chosenPath(status.settings) : t('No vault file chosen') }}</span>
			</p>
			<p v-if="status.file && status.file.path !== chosenPath(status.settings)" class="settings__file">
				{{ t('Newer backup in use: {name} ({date})', { name: status.file.name, date: formatDateTime(status.file.mtime) }) }}
			</p>
			<p v-else-if="status.settings.folder && !status.file" class="settings__file settings__file--warn">
				{{ t('The file is not there any more.') }}
			</p>
			<div class="settings__buttons">
				<NcButton @click="$emit('choose-vault')">
					{{ t('Choose vault file') }}
				</NcButton>
			</div>
			<NcCheckboxRadioSwitch :model-value="status.settings.follow"
				type="switch"
				@update:model-value="$emit('save', { follow: $event })">
				{{ t('Use newer Aegis backups in the same folder') }}
			</NcCheckboxRadioSwitch>
			<p class="settings__hint settings__hint--small">
				{{ t('Aegis saves every backup under a new name. With this on, the newest backup next to the chosen file is used; with it off, always exactly the chosen file.') }}
			</p>
		</NcAppSettingsSection>
		<NcAppSettingsSection id="aegisnc-security" :name="t('Security')">
			<p class="settings__hint">
				{{ t('The vault is decrypted in your browser. Your password and your secrets are never sent to the server and never stored.') }}
			</p>
			<NcTextField :model-value="String(status.settings.autolock)"
				type="number"
				min="0"
				max="240"
				:label="t('Lock after this many idle minutes (0 = only manually)')"
				@update:model-value="setAutolock" />
			<NcCheckboxRadioSwitch :model-value="status.settings.reveal"
				type="switch"
				@update:model-value="$emit('save', { reveal: $event })">
				{{ t('Hide codes until they are clicked') }}
			</NcCheckboxRadioSwitch>
			<NcCheckboxRadioSwitch :model-value="status.settings.clearClipboard"
				type="switch"
				@update:model-value="$emit('save', { clearClipboard: $event })">
				{{ t('Clear the clipboard 30 seconds after copying a code') }}
			</NcCheckboxRadioSwitch>
			<p class="settings__hint settings__hint--small">
				{{ t('Browsers allow this only while AegisNC is the active window; otherwise the clipboard is cleared when you come back.') }}
			</p>
		</NcAppSettingsSection>
	</NcAppSettingsDialog>
</template>

<script>
import { mdiFileKeyOutline } from '@mdi/js'
import NcAppSettingsDialog from '@nextcloud/vue/components/NcAppSettingsDialog'
import NcAppSettingsSection from '@nextcloud/vue/components/NcAppSettingsSection'
import NcButton from '@nextcloud/vue/components/NcButton'
import NcCheckboxRadioSwitch from '@nextcloud/vue/components/NcCheckboxRadioSwitch'
import NcIconSvgWrapper from '@nextcloud/vue/components/NcIconSvgWrapper'
import NcTextField from '@nextcloud/vue/components/NcTextField'
import { chosenPath, formatDateTime, t } from '../util.js'

export default {
	name: 'SettingsDialog',
	components: { NcAppSettingsDialog, NcAppSettingsSection, NcButton, NcCheckboxRadioSwitch, NcIconSvgWrapper, NcTextField },
	props: {
		open: { type: Boolean, default: false },
		status: { type: Object, required: true },
	},
	emits: ['update:open', 'choose-vault', 'save'],
	setup() {
		return { t, formatDateTime, chosenPath, mdiFileKeyOutline }
	},
	data() {
		return { autolockTimer: null }
	},
	methods: {
		setAutolock(value) {
			clearTimeout(this.autolockTimer)
			const minutes = parseInt(value, 10)
			if (Number.isNaN(minutes)) return
			this.autolockTimer = setTimeout(() => this.$emit('save', { autolock: minutes }), 600)
		},
	},
}
</script>

<style scoped>
.settings__hint {
	color: var(--color-text-maxcontrast);
	margin-bottom: 12px;
}

.settings__hint--small {
	margin: 4px 0 12px;
	font-size: .9em;
}

.settings__folder {
	display: flex;
	align-items: center;
	gap: 8px;
	font-weight: bold;
}

.settings__file {
	margin: 4px 0 12px 28px;
	color: var(--color-text-maxcontrast);
}

.settings__file--warn {
	color: var(--color-warning-text, var(--color-warning));
}

.settings__buttons {
	display: flex;
	flex-wrap: wrap;
	gap: 8px;
	margin-bottom: 12px;
}
</style>
