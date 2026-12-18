<script lang="ts">
	import type { Snippet } from 'svelte';
	import Chip from '#lib/components/Chip.svelte';
	import { rgb8ToCss } from './color.ts';
	import { SWATCHES } from './swatches.ts';
	import type { PaletaModeId, Rgb8 } from './types.ts';

	// Memorização: a cor certa grande, com o aviso "Decore essa cor".
	interface Props {
		mode: PaletaModeId;
		target: Rgb8;
		item: unknown;
		/** Barra de tempo, em cima. */
		timer?: Snippet;
	}

	let { mode, target, item, timer }: Props = $props();

	const Swatch = $derived(SWATCHES[mode]);
</script>

<section class="round">
	{@render timer?.()}
	<div class="fill">
		<Swatch color={rgb8ToCss(target)} {item} size="big">
			<Chip>Decore essa cor</Chip>
		</Swatch>
	</div>
</section>

<style>
	.round {
		display: flex;
		flex: 1;
		flex-direction: column;
		gap: var(--space-4);
	}

	.fill {
		display: flex;
		flex: 1;
		min-height: 16rem;
	}
</style>
