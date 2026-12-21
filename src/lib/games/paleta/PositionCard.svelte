<script lang="ts">
	import { formatPoints } from './text.ts';

	// A posição e a nota de quem vê numa rodada da sala.
	interface Props {
		position: number;
		/** Quantas pessoas jogaram a rodada. */
		total: number;
		/** Nota da rodada (0 a 1000). */
		score: number;
	}

	let { position, total, score }: Props = $props();
</script>

<p class={['position-card', { first: position === 1 }]}>
	<span class="place">{position}º</span>
	<span>de {total}</span>
	<span class="score"><strong>{formatPoints(score)}</strong> de 1.000</span>
</p>

<style>
	.position-card {
		display: flex;
		align-items: baseline;
		justify-content: center;
		gap: var(--space-2);
		padding: var(--space-1) var(--space-3);
		background: var(--white);
		border: var(--border);
		border-radius: var(--radius);
		box-shadow: var(--shadow);
		font-weight: 500;
	}

	.first {
		background: var(--yellow);
	}

	.place {
		font-size: var(--text-2xl);
		font-weight: 700;
		line-height: 1.1;
	}

	.score {
		margin-left: auto;
		font-size: var(--text-sm);
		font-variant-numeric: tabular-nums;
	}

	.score strong {
		font-size: var(--text-lg);
	}
</style>
