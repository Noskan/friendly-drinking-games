<script lang="ts">
	import type { PreviewProps } from '#lib/types.ts';
	import { createPreviewClock } from '#lib/utils/previewClock.svelte.ts';
	import { stateAt } from '#lib/utils/scene.ts';
	import { IMPOSTOR_PREVIEW, impostorPreviewScript } from './preview.ts';

	// Prévia do Impostor na home (decorativa). Parada, mostra o resultado: cartas abertas, a diferente destacada.
	let { playing }: PreviewProps = $props();

	const { words, odd, caption, revealCaption } = IMPOSTOR_PREVIEW;

	const clock = createPreviewClock(() => playing);
	const scene = $derived(
		clock.running ? stateAt(impostorPreviewScript, clock.elapsed) : impostorPreviewScript.final
	);
</script>

<div class={['preview', { reveal: scene.reveal }]} aria-hidden="true">
	<p class="caption">{scene.reveal ? revealCaption : caption}</p>
	<div class="cards">
		{#each words as word, i (i)}
			<div
				class={[
					'card',
					{
						open: i < scene.open,
						odd: i === odd,
						shake: clock.running && scene.reveal && i === odd
					}
				]}
			>
				<span class="face front">?</span>
				<span class="face back">{word}</span>
			</div>
		{/each}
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
	}

	.caption {
		font-size: 0.95em;
		font-weight: 700;
		line-height: 1.2;
	}

	.cards {
		display: grid;
		flex: 1;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		align-items: center;
		gap: 0.35em;
		min-height: 0;
		perspective: 700px;
	}

	/* Cartinha que vira em Y: frente com "?", verso com a palavra. */
	.card {
		position: relative;
		max-height: 100%;
		aspect-ratio: 3 / 4;
		transform-style: preserve-3d;
		transition:
			transform 480ms var(--ease-spring),
			scale 300ms var(--ease-spring);
	}

	.open {
		transform: rotateY(180deg);
	}

	.face {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		padding: 0.1em;
		border: var(--border-thin);
		border-radius: var(--radius-sm);
		backface-visibility: hidden;
		/* Pequeno o bastante para "Piscina" caber inteira na cartinha da Vitrine. */
		font-size: 0.66em;
		font-weight: 700;
		line-height: 1.1;
		text-align: center;
		overflow-wrap: anywhere;
	}

	.front {
		background: var(--bg);
		font-size: 1.4em;
	}

	.back {
		background: var(--white);
		transform: rotateY(180deg);
	}

	.reveal .odd {
		scale: 1.12;
	}

	.reveal .odd .back {
		background: var(--pink);
	}

	@media (prefers-reduced-motion: no-preference) {
		.shake {
			animation: shake 400ms;
		}
	}

	@keyframes shake {
		20% {
			translate: -3px 0;
		}
		40% {
			translate: 3px 0;
		}
		60% {
			translate: -2px 0;
		}
		80% {
			translate: 2px 0;
		}
	}
</style>
