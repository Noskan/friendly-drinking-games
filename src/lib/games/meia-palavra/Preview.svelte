<script lang="ts">
	import type { PreviewProps } from '#lib/types.ts';
	import { createPreviewClock } from '#lib/utils/previewClock.svelte.ts';
	import { stateAt } from '#lib/utils/scene.ts';
	import { MEIA_PALAVRA_PREVIEW, meiaPalavraPreviewScript } from './preview.ts';

	// Prévia do Meia palavra na home (decorativa). Parada, mostra a frase completa, a resposta com erro de
	// digitação em verde e a inventada em laranja.
	let { playing }: PreviewProps = $props();

	const { start, answer, answers } = MEIA_PALAVRA_PREVIEW;

	const clock = createPreviewClock(() => playing);
	const scene = $derived(
		clock.running ? stateAt(meiaPalavraPreviewScript, clock.elapsed) : meiaPalavraPreviewScript.final
	);
</script>

<div
	class={['preview', { hidden: scene.hidden, answered: scene.answered, revealed: scene.revealed }]}
	aria-hidden="true"
>
	<p class="phrase">
		{start}
		<span class="blank"><span class="answer">{answer}</span></span>
	</p>
	<div class="list">
		{#each answers as item (item.name)}
			<div class={['row', item.correct ? 'right' : 'wrong']}>
				<span class="text">{item.text}</span>
				<span class="tag">{item.tag}</span>
			</div>
		{/each}
	</div>
</div>

<style>
	/* Medidas em em: a cena acompanha o tamanho da telinha. */
	.preview {
		display: flex;
		flex-direction: column;
		justify-content: space-between;
		gap: 0.45em;
		width: 100%;
		height: 100%;
		transition: opacity 280ms;
	}

	.hidden {
		opacity: 0;
	}

	.phrase {
		font-weight: 700;
		line-height: 1.3;
	}

	.blank {
		display: inline-block;
		padding: 0 0.3em;
		background: var(--yellow);
		border: 1.5px solid var(--ink);
		border-radius: var(--radius-sm);
		line-height: 1.15;
		white-space: nowrap;
	}

	.answer {
		visibility: hidden;
	}

	.revealed .answer {
		visibility: visible;
	}

	.list {
		display: flex;
		flex-direction: column;
		gap: 0.35em;
	}

	.row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.35em;
		padding: 0.35em 0.55em;
		background: var(--white);
		border: var(--border-thin);
		border-radius: var(--radius-sm);
		box-shadow: var(--shadow-sm);
		font-size: 0.78em;
		font-weight: 700;
		line-height: 1.15;
		opacity: 0;
		translate: 0 0.5em;
		transition:
			background-color 200ms,
			opacity 180ms,
			translate 320ms var(--ease-spring);
	}

	.answered .row {
		opacity: 1;
		translate: 0 0;
	}

	.revealed .right {
		background: var(--teal);
	}

	.revealed .wrong {
		background: var(--orange);
	}

	.text {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.tag {
		flex-shrink: 0;
		padding: 0.05em 0.4em;
		background: var(--white);
		border: 1.5px solid var(--ink);
		border-radius: var(--radius-pill);
		font-size: 0.85em;
		white-space: nowrap;
		scale: 0;
		opacity: 0;
		transform-origin: right center;
	}

	.revealed .tag {
		scale: 1;
		opacity: 1;
		transition:
			scale 320ms var(--ease-spring),
			opacity 180ms;
	}
</style>
