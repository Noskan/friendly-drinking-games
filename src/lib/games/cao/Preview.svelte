<script lang="ts">
	import type { PreviewProps } from '#lib/types.ts';
	import { createPreviewClock } from '#lib/utils/previewClock.svelte.ts';
	import { stateAt } from '#lib/utils/scene.ts';
	import { CAO_PREVIEW, caoPreviewScript } from './preview.ts';

	// Prévia do Caô na home (decorativa). Parada, mostra a pergunta, o caô em amarelo (que enganou)
	// e a resposta absurda verdadeira em verde.
	let { playing }: PreviewProps = $props();

	const { prompt, options } = CAO_PREVIEW;
	const parts = prompt.split('____');

	const clock = createPreviewClock(() => playing);
	const scene = $derived(
		clock.running ? stateAt(caoPreviewScript, clock.elapsed) : caoPreviewScript.final
	);
</script>

<div
	class={['preview', { hidden: scene.hidden, picked: scene.picked, revealed: scene.revealed }]}
	aria-hidden="true"
>
	<p class="prompt">
		{#each parts as part, i (i)}
			{part}{#if i < parts.length - 1}<span class="blank">____</span>{/if}
		{/each}
	</p>
	<div class="list">
		{#each options as option (option.text)}
			<div class={['opt', option.isTruth ? 'truth' : 'bluff']}>
				<span class="opt-text">{option.text}</span>
				<span class="tag">{option.tag}</span>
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

	.prompt {
		font-size: 0.85em;
		font-weight: 700;
		line-height: 1.2;
	}

	.blank {
		display: inline-block;
		padding: 0 0.25em;
		background: var(--yellow);
		border: 1.5px solid var(--ink);
		border-radius: var(--radius-sm);
		font-size: 0.85em;
		line-height: 1.05;
	}

	.list {
		display: flex;
		flex-direction: column;
		gap: 0.35em;
	}

	.opt {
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
		transition:
			background-color 200ms,
			translate 140ms var(--ease-spring),
			box-shadow 140ms;
	}

	.opt-text {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.picked .bluff {
		translate: 1px 1px;
		box-shadow: none;
	}

	.revealed .bluff {
		translate: 0 0;
		background: var(--yellow);
		box-shadow: var(--shadow-sm);
	}

	.revealed .truth {
		background: var(--teal);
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
