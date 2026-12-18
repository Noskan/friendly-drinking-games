<script lang="ts">
	import { rgb8ToCss } from './color.ts';
	import { SWATCHES } from './swatches.ts';
	import type { PaletaModeId, Rgb8 } from './types.ts';

	// "Era essa" ao lado do palpite. Na sala, a posição do palpite vai no canto (1º em amarelo).
	interface Props {
		mode: PaletaModeId;
		target: Rgb8;
		guess: Rgb8;
		item: unknown;
		/** Legenda do palpite ("Você fez", "Você fez · 5º de 12"). */
		guessLabel: string;
		/** Posição na rodada (sala). */
		position?: number | null;
	}

	let { mode, target, guess, item, guessLabel, position = null }: Props = $props();

	const Swatch = $derived(SWATCHES[mode]);
</script>

<div class={['pair', { compact: position !== null }]}>
	<div class="pair-item">
		<div class="pair-swatch">
			<Swatch color={rgb8ToCss(target)} {item} size="big" />
		</div>
		<p class="pair-label">Era essa</p>
	</div>
	<div class="pair-item">
		<div class="pair-swatch">
			<Swatch color={rgb8ToCss(guess)} {item} size="big" />
			{#if position !== null}
				<span class={['badge', { first: position === 1 }]} aria-hidden="true">{position}º</span>
			{/if}
		</div>
		<p class="pair-label">{guessLabel}</p>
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
		position: relative;
		display: flex;
		height: 8.125rem;
	}

	/* Na sala o mural vem embaixo: o par cede altura para caber tudo na tela. */
	.compact .pair-item {
		gap: var(--space-1);
	}

	.compact .pair-swatch {
		height: 6rem;
	}

	.pair-label {
		font-size: var(--text-sm);
		font-weight: 500;
		text-align: center;
	}

	.badge {
		position: absolute;
		top: var(--space-2);
		left: var(--space-2);
		padding: 0 var(--space-2);
		background: var(--white);
		border: var(--border-thin);
		border-radius: var(--radius-pill);
		font-weight: 700;
		font-variant-numeric: tabular-nums;
	}

	.badge.first {
		background: var(--yellow);
	}
</style>
