<script lang="ts">
	import type { PreviewProps } from '#lib/types.ts';
	import { createPreviewClock } from '#lib/utils/previewClock.svelte.ts';
	import { stateAt } from '#lib/utils/scene.ts';
	import { CHUTOMETRO_PREVIEW, chutometroPreviewScript } from './preview.ts';

	// Prévia do Chutômetro na home (decorativa). Parada, mostra o resultado: a resposta na régua e quem ficou
	// mais longe dela em laranja, com o selo "−1 vida".
	let { playing }: PreviewProps = $props();

	const { question, answer, min, max, guesses, loser } = CHUTOMETRO_PREVIEW;
	const loserValue = guesses[loser].value;

	const clock = createPreviewClock(() => playing);
	const scene = $derived(
		clock.running ? stateAt(chutometroPreviewScript, clock.elapsed) : chutometroPreviewScript.final
	);
	const pct = (value: number) => `${((value - min) / (max - min)) * 100}%`;
	const pctWidth = (a: number, b: number) => `${(Math.abs(b - a) / (max - min)) * 100}%`;
</script>

<div
	class={[
		'preview',
		{ hidden: scene.hidden, guesses: scene.guesses, answer: scene.answer, lost: scene.loser }
	]}
	aria-hidden="true"
>
	<p class="question">{question}</p>
	<div class="ruler">
		<div class="line"></div>
		<div
			class="distance"
			style:left={pct(Math.min(loserValue, answer))}
			style:width={pctWidth(loserValue, answer)}
		></div>
		{#each guesses as guess, i (guess.name)}
			<div
				class={[
					'mark',
					{ loser: i === loser, shake: clock.running && scene.loser && i === loser }
				]}
				style:left={pct(guess.value)}
				style:--i={i}
			>
				<span class="label"><b>{guess.value}</b>{guess.name}</span>
				<span class="dot"></span>
			</div>
		{/each}
		<div class="target" style:left={pct(answer)}>
			<span class="tick"></span>
			<span class="value">{answer}</span>
		</div>
		<span class="badge" style:left={pct(loserValue)}>−1 vida</span>
	</div>
</div>

<style>
	/* Medidas em em: a cena acompanha o tamanho da telinha. */
	.preview {
		display: flex;
		flex-direction: column;
		gap: 0.35em;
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

	/* A régua fica no meio da área; chutes em cima, resposta e selo embaixo. */
	.ruler {
		--y: 52%;

		position: relative;
		flex: 1;
		min-height: 0;
		margin: 0 0.3em;
	}

	.line {
		position: absolute;
		top: var(--y);
		right: 0;
		left: 0;
		height: 0.65em;
		background: var(--white);
		border: var(--border-thin);
		border-radius: var(--radius-pill);
		translate: 0 -50%;
	}

	/* Distância do mais longe até a resposta: cresce a partir da resposta. Com `scale`, não `transform`: no
	   build, o minificador funde `translate` e `transform` da mesma regra num `transform` só, e o
	   `transform` de `.lost` apagava a centralização (a barra descia meia altura). */
	.distance {
		position: absolute;
		top: var(--y);
		height: 0.65em;
		background: var(--orange);
		border-block: var(--border-thin);
		scale: 0 1;
		transform-origin: right;
		translate: 0 -50%;
	}

	.lost .distance {
		scale: 1;
		transition: scale 420ms var(--ease-spring);
	}

	.mark {
		position: absolute;
		top: var(--y);
		display: flex;
		flex-direction: column;
		align-items: center;
		scale: 0;
		translate: -50% calc(-100% + 0.4em);
		transform-origin: 50% calc(100% - 0.4em);
	}

	/* Aparecem juntos (a revelação), com um tico de cascata. Somem sem transição na troca de volta. */
	.guesses .mark {
		scale: 1;
		transition: scale 380ms var(--ease-spring) calc(var(--i) * 90ms);
	}

	.label {
		display: flex;
		flex-direction: column;
		align-items: center;
		margin-bottom: 0.2em;
		font-size: 0.7em;
		line-height: 1.15;
	}

	.label b {
		font-size: 1.15em;
	}

	.dot {
		width: 0.8em;
		height: 0.8em;
		background: var(--blue);
		border: var(--border-thin);
		border-radius: 50%;
	}

	.lost .loser .dot {
		background: var(--orange);
	}

	.target {
		position: absolute;
		top: var(--y);
		display: flex;
		flex-direction: column;
		align-items: center;
		opacity: 0;
		translate: -50% -0.65em;
	}

	.answer .target {
		opacity: 1;
		transition: opacity 200ms;
	}

	.tick {
		width: 0.6em;
		height: 1.3em;
		background: var(--teal);
		border: var(--border-thin);
		border-radius: var(--radius-sm);
	}

	.value {
		margin-top: 0.15em;
		padding: 0 0.4em;
		background: var(--teal);
		border: var(--border-thin);
		border-radius: var(--radius-pill);
		font-size: 0.7em;
		font-weight: 700;
	}

	.badge {
		position: absolute;
		top: calc(var(--y) + 0.75em);
		padding: 0.05em 0.45em;
		background: var(--orange);
		border: var(--border-thin);
		border-radius: var(--radius-pill);
		box-shadow: var(--shadow-sm);
		font-size: 0.72em;
		font-weight: 700;
		white-space: nowrap;
		transform: translateX(-50%) scale(0) rotate(-8deg);
	}

	.lost .badge {
		transform: translateX(-50%) scale(1) rotate(-4deg);
		transition: transform 320ms var(--ease-spring) 120ms;
	}

	@media (prefers-reduced-motion: no-preference) {
		.shake .dot {
			animation: shake 340ms 120ms;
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
