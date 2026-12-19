<script lang="ts">
	import { rgb8ToCss } from './color.ts';
	import { SWATCHES } from './swatches.ts';
	import type { PaletaModeId, Rgb8 } from './types.ts';

	// "Era essa" ao lado do palpite, do mesmo tamanho.
	interface Props {
		mode: PaletaModeId;
		target: Rgb8;
		guess: Rgb8;
		item: unknown;
	}

	let { mode, target, guess, item }: Props = $props();

	const Swatch = $derived(SWATCHES[mode]);
</script>

<div class="pair">
	<div class="pair-item">
		<div class="pair-swatch">
			<Swatch color={rgb8ToCss(target)} {item} size="big" />
		</div>
		<p class="pair-label">Era essa</p>
	</div>
	<div class="pair-item">
		<div class="pair-swatch">
			<Swatch color={rgb8ToCss(guess)} {item} size="big" />
		</div>
		<p class="pair-label">Você fez</p>
	</div>
</div>

<style>
	.pair {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: var(--space-3);
	}

	.pair-item {
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
	}

	.pair-swatch {
		display: flex;
		height: 8.125rem;
	}

	.pair-label {
		font-size: var(--text-sm);
		font-weight: 500;
		text-align: center;
	}
</style>
