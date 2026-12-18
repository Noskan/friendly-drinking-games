<script lang="ts">
	import Card from '#lib/components/Card.svelte';
	import { getMode } from './catalog.ts';
	import { pickDemo } from './demo.ts';
	import ModeDemo from './ModeDemo.svelte';
	import { preloadItems, SWATCHES } from './swatches.ts';
	import type { PaletaSalaSettings } from './types.ts';

	// O que o anfitrião escolheu, para quem espera na sala.
	interface Props {
		settings: PaletaSalaSettings;
	}

	let { settings }: Props = $props();

	const modeId = $derived(settings.mode);
	const mode = $derived(getMode(modeId));
	/** Exemplo sorteado de novo só quando o modo muda. */
	const demo = $derived(pickDemo(mode, Math.random));
	$effect(() => preloadItems(modeId, [demo.item]));

	const details = $derived(
		[
			`${settings.rounds} rodadas`,
			...(mode.timings.showMs > 0 ? [`memorizar ${settings.showMs / 1000}s`] : []),
			`pintar ${settings.adjustMs / 1000}s`
		].join(' · ')
	);
</script>

<Card>
	<div>
		<p class="name">{mode.name}</p>
		<p class="details">{details}</p>
	</div>
	<p>{mode.blurb}</p>
	<ModeDemo swatch={SWATCHES[modeId]} {demo} />
</Card>

<style>
	.name {
		font-size: var(--text-xl);
		font-weight: 700;
		line-height: 1.1;
	}

	.details {
		font-weight: 500;
	}
</style>
