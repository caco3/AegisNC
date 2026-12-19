<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<template>
	<span class="wheel"
		role="img"
		:title="title"
		:aria-label="t('{n} seconds left', { n: Math.ceil(remaining) })">
		<svg viewBox="0 0 36 36"
			:width="size"
			:height="size"
			aria-hidden="true">
			<circle cx="18"
				cy="18"
				r="15"
				class="wheel__track" />
			<circle cx="18"
				cy="18"
				r="15"
				class="wheel__bar"
				:class="{ 'wheel__bar--soon': remaining <= 5 }"
				:stroke-dasharray="CIRCUMFERENCE"
				:stroke-dashoffset="CIRCUMFERENCE * (1 - remaining / period)" />
		</svg>
	</span>
</template>

<script>
import { t } from '../util.js'

const CIRCUMFERENCE = 2 * Math.PI * 15

/** The countdown ring: the part of the rotation time that is left. */
export default {
	name: 'CountdownWheel',
	props: {
		/** Rotation time in seconds. */
		period: { type: Number, required: true },
		/** Seconds until the code changes. */
		remaining: { type: Number, required: true },
		size: { type: Number, default: 28 },
		title: { type: String, default: '' },
	},
	setup() {
		return { t, CIRCUMFERENCE }
	},
}
</script>

<style scoped>
.wheel {
	flex: none;
	display: flex;
}

.wheel svg {
	transform: rotate(-90deg);
}

.wheel__track,
.wheel__bar {
	fill: none;
	stroke-width: 5;
}

.wheel__track {
	stroke: var(--color-background-darker);
}

.wheel__bar {
	stroke: var(--color-primary-element);
	transition: stroke-dashoffset .25s linear;
}

.wheel__bar--soon {
	stroke: var(--color-error);
}
</style>
