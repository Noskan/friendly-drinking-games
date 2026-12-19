<script lang="ts">
	import Card from '#lib/components/Card.svelte';
	import { getMode } from './catalog.ts';
	import { pickDemo } from './demo.ts';
	import ModeDemo from './ModeDemo.svelte';
	import { preloadItems, SWATCHES } from './swatches.ts';
	import { settingsText } from './text.ts';
	import type { PaletaSalaSettings } from './types.ts';

	// O que o anfitrião escolheu, para quem espera na sala.
	interface Props {
		settings: PaletaSalaSettings;
		hostName: string;
	}

	let { settings, hostName }: Props = $props();

	const modeId = $derived(settings.mode);
	const mode = $derived(getMode(modeId));
	/** Exemplo sorteado de novo só quando o modo muda. */
	const demo = $derived(pickDemo(mode, Math.random));
	$effect(() => preloadItems(modeId, [demo.item]));

	const details = $derived(settingsText(settings, { memorizes: mode.timings.showMs > 0, hostName }));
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
