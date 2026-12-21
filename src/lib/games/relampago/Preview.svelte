<script lang="ts">
	import type { PreviewProps } from '#lib/types.ts';
	import { createPreviewClock } from '#lib/utils/previewClock.svelte.ts';
	import { stateAt } from '#lib/utils/scene.ts';
	import { RELAMPAGO_PREVIEW, relampagoPreviewScript } from './preview.ts';

	// Prévia do Relâmpago na home (decorativa). Parada, mostra o resultado do Sinal verde: quem queimou em
	// laranja, perdendo um copinho.
	let { playing }: PreviewProps = $props();

	const { prova, entries } = RELAMPAGO_PREVIEW;

	const clock = createPreviewClock(() => playing);
	const scene = $derived(
		clock.running ? stateAt(relampagoPreviewScript, clock.elapsed) : relampagoPreviewScript.final
	);
</script>

<div class={['preview', scene.step, { hidden: scene.hidden }]} aria-hidden="true">
	<p class="title">🚦 {prova}</p>
	<div class="layers">
		<div class="signal">
			<span class="wait-text">Espere…</span>
			<span class="go-text">AGORA!</span>
		</div>
		<ol class="results">
			{#each entries as entry, i (entry.name)}
				<li class={['row', { lost: entry.lost }]}>
					<span class="pos">{entry.lost ? '✗' : i + 1}</span>
					<span class="name">{entry.name}</span>
					<span class="time">{entry.text}</span>
					{#if entry.lost}<span class="tag">−1 copinho</span>{/if}
				</li>
			{/each}
		</ol>
	</div>
</div>

<style>
	/* Medidas em em: a cena acompanha o tamanho da telinha. */
	.preview {
		display: flex;
		flex-direction: column;
		gap: 0.45em;
		width: 100%;
		height: 100%;
		transition: opacity 280ms;
	}

	.hidden {
		opacity: 0;
	}

	.title {
		font-weight: 700;
		line-height: 1.2;
	}

	/* O sinal e o resultado ocupam o mesmo lugar: um some, o outro aparece. */
	.layers {
		display: grid;
		flex: 1;
	}

	.signal,
	.results {
		grid-area: 1 / 1;
		transition: opacity 220ms;
	}

	.signal {
		display: grid;
		place-items: center;
		background: var(--orange);
		border: var(--border-thin);
		border-radius: var(--radius-sm);
		box-shadow: var(--shadow-sm);
		font-size: 1.35em;
		font-weight: 700;
	}

	.wait-text,
	.go-text {
		grid-area: 1 / 1;
	}

	.go .signal {
		background: var(--teal);
	}

	.go-text,
	.go .wait-text {
		visibility: hidden;
	}

	.go .go-text {
		visibility: visible;
	}

	.results,
	.result .signal {
		opacity: 0;
	}

	.result .results {
		opacity: 1;
	}

	.results {
		display: flex;
		flex-direction: column;
		justify-content: end;
		gap: 0.35em;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.row {
		display: flex;
		align-items: center;
		gap: 0.45em;
		padding: 0.3em 0.55em;
		background: var(--white);
		border: var(--border-thin);
		border-radius: var(--radius-sm);
		box-shadow: var(--shadow-sm);
		font-size: 0.78em;
		font-weight: 700;
		line-height: 1.15;
	}

	.row.lost {
		background: var(--orange);
	}

	.pos {
		width: 0.9em;
		text-align: center;
	}

	.name {
		flex: 1;
		min-width: 0;
		overflow: hidden;
		font-weight: 500;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.time {
		font-variant-numeric: tabular-nums;
	}

	.tag {
		flex-shrink: 0;
		padding: 0.05em 0.4em;
		background: var(--white);
		border: 1.5px solid var(--ink);
		border-radius: var(--radius-pill);
		font-size: 0.85em;
		white-space: nowrap;
	}

	@media (prefers-reduced-motion: no-preference) {
		.row {
			transition:
				opacity 180ms,
				translate 320ms var(--ease-spring);
		}

		.preview:not(.result) .row {
			opacity: 0;
			translate: 0 0.5em;
		}

		.row:nth-child(2) {
			transition-delay: 90ms;
		}

		.row:nth-child(3) {
			transition-delay: 180ms;
		}
	}
</style>
