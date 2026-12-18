<script lang="ts">
	import { countdownLabel } from './timeline.ts';

	// Contagem "Prepare-se, 3, 2, 1" no meio da tela.
	interface Props {
		remainingMs: number;
	}

	let { remainingMs }: Props = $props();

	const label = $derived(countdownLabel(remainingMs));
</script>

<section class="count">
	{#key label}
		<p class={['count-box', label.length > 1 ? 'word' : 'number']}>{label}</p>
	{/key}
</section>

<style>
	.count {
		display: grid;
		flex: 1;
		place-items: center;
		min-height: 20rem;
	}

	.count-box {
		display: grid;
		place-items: center;
		width: 13.75rem;
		height: 13.75rem;
		padding: var(--space-4);
		background: var(--yellow);
		border: var(--border);
		border-radius: var(--radius);
		box-shadow: var(--shadow-lg);
		font-weight: 700;
		line-height: 1;
		letter-spacing: -0.03em;
		text-align: center;
	}

	.word {
		font-size: var(--text-2xl);
	}

	.number {
		font-size: 7.5rem;
		font-variant-numeric: tabular-nums;
	}

	@media (prefers-reduced-motion: no-preference) {
		.count-box {
			animation: pop 220ms ease-out;
		}

		@keyframes pop {
			from {
				transform: scale(0.7);
			}
			to {
				transform: scale(1);
			}
		}
	}
</style>
