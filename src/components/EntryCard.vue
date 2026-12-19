<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<template>
	<li class="entry" :class="{ 'entry--error': !!otp.error, 'entry--compact': compact }">
		<button type="button"
			class="entry__button"
			:title="tooltip"
			:disabled="!!otp.error"
			@click="$emit('copy', entry, otp.code)">
			<span class="entry__icon" :style="iconStyle">
				<img v-if="entry.icon" :src="entry.icon" alt="">
				<span v-else aria-hidden="true">{{ initial }}</span>
			</span>
			<span class="entry__text">
				<span class="entry__issuer">
					{{ entry.issuer || entry.name }}
					<NcIconSvgWrapper v-if="entry.favorite"
						class="entry__star"
						:path="mdiStar"
						:size="14" />
				</span>
				<span v-if="entry.issuer && entry.name" class="entry__name">{{ entry.name }}</span>
				<span v-if="otp.error" class="entry__code entry__code--error">
					{{ otp.error === 'unsupported' ? t('{type} codes are not supported', { type: typeName }) : t('Invalid secret') }}
				</span>
				<span v-else class="entry__code" :class="{ 'entry__code--soon': expiring }">
					{{ hidden ? '••• •••' : formatCode(otp.code, entry.type) }}
				</span>
			</span>
			<span v-if="!otp.error && otp.period" class="entry__timer" :aria-label="t('{n} seconds left', { n: Math.ceil(otp.remaining) })">
				<svg viewBox="0 0 36 36"
					:width="compact ? 22 : 28"
					:height="compact ? 22 : 28"
					aria-hidden="true">
					<circle cx="18"
						cy="18"
						r="15"
						class="entry__timer-track" />
					<circle cx="18"
						cy="18"
						r="15"
						class="entry__timer-bar"
						:class="{ 'entry__timer-bar--soon': expiring }"
						:stroke-dasharray="CIRCUMFERENCE"
						:stroke-dashoffset="CIRCUMFERENCE * (1 - otp.remaining / otp.period)" />
				</svg>
			</span>
			<span v-else-if="entry.type === 'hotp'" class="entry__counter" :title="t('HOTP counter; the code changes when it is used in the Aegis app')">
				#{{ entry.info.counter || 0 }}
			</span>
		</button>
	</li>
</template>

<script>
import { mdiStar } from '@mdi/js'
import NcIconSvgWrapper from '@nextcloud/vue/components/NcIconSvgWrapper'
import { codeFor, formatCode } from '../otp.js'
import { t } from '../util.js'

const CIRCUMFERENCE = 2 * Math.PI * 15
const COLOURS = ['#0082c9', '#c2410c', '#15803d', '#7c3aed', '#b91c1c', '#0f766e', '#a16207', '#be185d']

export default {
	name: 'EntryCard',
	components: { NcIconSvgWrapper },
	props: {
		entry: { type: Object, required: true },
		now: { type: Number, required: true },
		hidden: { type: Boolean, default: false },
		/** One line per entry: icon, code, issuer and account, timer. */
		compact: { type: Boolean, default: false },
	},
	emits: ['copy'],
	setup() {
		return { t, formatCode, mdiStar, CIRCUMFERENCE }
	},
	computed: {
		otp() {
			return codeFor(this.entry, this.now)
		},
		expiring() {
			return this.otp.period > 0 && this.otp.remaining <= 5
		},
		initial() {
			return (this.entry.issuer || this.entry.name || '?').trim().charAt(0).toUpperCase()
		},
		iconStyle() {
			if (this.entry.icon) return {}
			let hash = 0
			for (const ch of this.entry.issuer || this.entry.name) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0
			return { background: COLOURS[hash % COLOURS.length] }
		},
		typeName() {
			return this.entry.type.toUpperCase()
		},
		tooltip() {
			const parts = [this.hidden ? t('Click to show and copy the code') : t('Click to copy the code')]
			// Notes may hold recovery codes: not shown while codes are hidden.
			if (this.entry.note && !this.hidden) parts.push(this.entry.note)
			return parts.join('\n\n')
		},
	},
}
</script>

<style scoped>
.entry {
	list-style: none;
}

.entry__button {
	all: unset;
	box-sizing: border-box;
	display: flex;
	align-items: center;
	gap: 12px;
	width: 100%;
	height: 100%;
	padding: 10px 14px;
	border: 1px solid var(--color-border);
	border-radius: var(--border-radius-large);
	background: var(--color-main-background);
	cursor: pointer;
}

.entry__button:hover,
.entry__button:focus-visible {
	background: var(--color-background-hover);
	border-color: var(--color-primary-element);
}

.entry__button:focus-visible {
	outline: 2px solid var(--color-primary-element);
	outline-offset: 2px;
}

.entry--error .entry__button {
	cursor: default;
	opacity: .7;
}

.entry__icon {
	flex: 0 0 40px;
	display: flex;
	align-items: center;
	justify-content: center;
	width: 40px;
	height: 40px;
	border-radius: 50%;
	overflow: hidden;
	color: #fff;
	font-weight: bold;
	font-size: 18px;
}

.entry__icon img {
	width: 100%;
	height: 100%;
	object-fit: cover;
}

.entry__text {
	flex: 1 1 auto;
	min-width: 0;
	display: flex;
	flex-direction: column;
}

.entry__issuer,
.entry__name {
	overflow: hidden;
	white-space: nowrap;
	text-overflow: ellipsis;
}

.entry__issuer {
	display: flex;
	align-items: center;
	gap: 4px;
	font-weight: bold;
}

.entry__star {
	flex: none;
	color: var(--color-warning-text, #a16207);
}

.entry__name {
	color: var(--color-text-maxcontrast);
	font-size: .9em;
}

.entry__code {
	margin-top: 2px;
	font-family: var(--font-face-monospace, monospace);
	font-size: 26px;
	line-height: 1.2;
	letter-spacing: .04em;
	color: var(--color-main-text);
	white-space: nowrap;
}

.entry__code--soon {
	color: var(--color-error-text, var(--color-error));
}

.entry__code--error {
	font-family: inherit;
	font-size: .9em;
	color: var(--color-text-maxcontrast);
	white-space: normal;
}

.entry__timer {
	flex: none;
	display: flex;
}

.entry__timer svg {
	transform: rotate(-90deg);
}

.entry__timer-track,
.entry__timer-bar {
	fill: none;
	stroke-width: 5;
}

.entry__timer-track {
	stroke: var(--color-background-darker);
}

.entry__timer-bar {
	stroke: var(--color-primary-element);
	transition: stroke-dashoffset .25s linear;
}

.entry__timer-bar--soon {
	stroke: var(--color-error);
}

.entry__counter {
	flex: none;
	color: var(--color-text-maxcontrast);
	font-size: .85em;
}
.entry--compact .entry__button {
	gap: 10px;
	padding: 4px 10px;
}

.entry--compact .entry__icon {
	flex-basis: 28px;
	width: 28px;
	height: 28px;
	font-size: 14px;
}

.entry--compact .entry__text {
	flex-direction: row;
	flex-wrap: nowrap;
	align-items: baseline;
	column-gap: 10px;
}

.entry--compact .entry__issuer,
.entry--compact .entry__name {
	flex: 0 1 auto;
	min-width: 0;
}

.entry--compact .entry__code {
	order: -1;
	flex: 0 0 auto;
	min-width: 7.5ch;
	margin: 0;
	font-size: 20px;
}
.entry--compact .entry__code--error {
	order: 0;
	font-size: .9em;
}
</style>
