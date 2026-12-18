<script lang="ts">
	import ColorSlider from '#lib/components/ColorSlider.svelte';
	import { HUE_TRACK } from './color.ts';

	// Uma escolha da partida numa barra: rodadas e, na sala, os tempos.
	interface Props {
		label: string;
		value: number;
		min: number;
		max: number;
		step: number;
		/** O valor por extenso ("5 rodadas", "10 segundos"). */
		text: string;
		onchange: (value: number) => void;
	}

	let { label, value, min, max, step, text, onchange }: Props = $props();
</script>

<div class="field">
	<p class="label" aria-hidden="true">{label}</p>
	<p class="big">{text}</p>
	<ColorSlider {value} {min} {max} {step} {label} valueText={text} track={HUE_TRACK} {onchange} />
</div>

<style>
	.field {
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
	}

	.label {
		font-size: var(--text-sm);
		font-weight: 700;
		text-transform: uppercase;
		letter-spacing: 0.06em;
	}

	.big {
		font-size: var(--text-2xl);
		font-weight: 700;
		line-height: 1.1;
		text-wrap: balance;
	}
</style>
