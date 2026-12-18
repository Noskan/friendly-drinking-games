<script lang="ts">
	import type { PreviewProps } from '#lib/types.ts';
	import { createPreviewClock } from '#lib/utils/previewClock.svelte.ts';
	import { stateAt } from '#lib/utils/scene.ts';
	import { QUIZ_PREVIEW, quizPreviewScript } from './preview.ts';

	// Prévia do Quiz na home (decorativa). Parada, mostra o resultado: a errada laranja e a certa verde.
	let { playing }: PreviewProps = $props();

	const clock = createPreviewClock(() => playing);
	const phase = $derived(clock.running ? stateAt(quizPreviewScript, clock.elapsed) : quizPreviewScript.final);
	const answered = $derived(phase === 'reveal' || phase === 'fade');
</script>

<div class={['preview', { hidden: phase === 'blank' || phase === 'fade' }]} aria-hidden="true">
	<p class="question">{QUIZ_PREVIEW.question}</p>
	<ul class="options">
		{#each QUIZ_PREVIEW.options as option, i (option)}
			{@const isWrong = i === QUIZ_PREVIEW.wrong && (phase === 'wrong' || answered)}
			{@const isRight = i === QUIZ_PREVIEW.right && answered}
			<li
				class={[
					'option',
					{
						pressed: i === QUIZ_PREVIEW.wrong && phase === 'press',
						wrong: isWrong,
						shake: i === QUIZ_PREVIEW.wrong && phase === 'wrong',
						right: isRight
					}
				]}
			>
				<span>{option}</span>
				{#if isWrong}<span class="mark">✗</span>{:else if isRight}<span class="mark">✓</span>{/if}
			</li>
		{/each}
	</ul>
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

	.question {
		font-size: 0.95em;
		font-weight: 700;
		line-height: 1.2;
	}

	.options {
		display: grid;
		gap: 0.35em;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	/* Botãozinho de alternativa, com a cara do Button em miniatura. */
	.option {
		display: flex;
		justify-content: space-between;
		gap: 0.5em;
		padding: 0.28em 0.6em;
		background: var(--white);
		border: var(--border-thin);
		border-radius: var(--radius-sm);
		box-shadow: var(--shadow-sm);
		font-size: 0.85em;
		font-weight: 500;
		line-height: 1.3;
		transition:
			background-color 160ms,
			transform 110ms,
			box-shadow 110ms;
	}

	.mark {
		font-weight: 700;
	}

	.pressed {
		box-shadow: none;
	}

	.wrong {
		background: var(--orange);
	}

	.right {
		background: var(--teal);
	}

	@media (prefers-reduced-motion: no-preference) {
		.pressed {
			transform: translate(2px, 2px);
		}

		.shake {
			animation: shake 340ms;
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
