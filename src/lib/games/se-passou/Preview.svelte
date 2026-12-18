<script lang="ts">
	import type { PreviewProps } from '#lib/types.ts';
	import { createPreviewClock } from '#lib/utils/previewClock.svelte.ts';
	import { stateAt } from '#lib/utils/scene.ts';
	import { SE_PASSOU_PREVIEW, sePassouPreviewScript } from './preview.ts';

	// Prévia do Se passou na home (decorativa). Parada, mostra o resultado: a última barra passou da resposta.
	let { playing }: PreviewProps = $props();

	const { question, answer, max, guesses } = SE_PASSOU_PREVIEW;
	const last = guesses.length - 1;

	const clock = createPreviewClock(() => playing);
	const scene = $derived(
		clock.running ? stateAt(sePassouPreviewScript, clock.elapsed) : sePassouPreviewScript.final
	);
	const pct = (value: number) => `${(value / max) * 100}%`;
</script>

<div class={['preview', { hidden: scene.hidden, revealed: scene.revealed }]} aria-hidden="true">
	<p class="question">{question}</p>
	<div class="plot">
		<div class="limit" style:bottom={pct(answer)}><span>{answer}</span></div>
		{#each guesses as guess, i (guess.name)}
			<div
				class={[
					'col',
					{
						on: i < scene.bars,
						bust: scene.revealed && i === last,
						shake: clock.running && scene.revealed && i === last
					}
				]}
			>
				<div class="bar" style:--height={pct(guess.value)}></div>
			</div>
		{/each}
		<span class="badge">Passou!</span>
	</div>
	<div class="names">
		{#each guesses as guess, i (guess.name)}
			<span class={{ on: i < scene.bars }}><b>{guess.value}</b>{guess.name}</span>
		{/each}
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

	.plot {
		position: relative;
		display: flex;
		flex: 1;
		align-items: flex-end;
		gap: 0.6em;
		min-height: 0;
		padding: 0 0.3em;
		border-bottom: var(--border-thin);
	}

	.col {
		display: flex;
		flex: 1;
		align-items: flex-end;
		height: 100%;
	}

	/* Some sem transição (troca de volta) e sobe com mola. Escondida, senão a borda vira um risco no chão. */
	.bar {
		width: 100%;
		height: 0;
		visibility: hidden;
		background: var(--blue);
		border: var(--border-thin);
		border-bottom: 0;
		border-radius: var(--radius-sm) var(--radius-sm) 0 0;
	}

	.on .bar {
		height: var(--height);
		visibility: visible;
		transition: height 480ms var(--ease-spring);
	}

	.bust .bar {
		background: var(--orange);
	}

	/* Linha da resposta, à mostra quando alguém passou. */
	.limit {
		position: absolute;
		right: 0;
		left: 0;
		border-top: 2px dashed var(--ink);
		opacity: 0;
		transition: opacity 200ms;
	}

	.limit span {
		position: absolute;
		top: -0.85em;
		left: 0;
		padding: 0 0.35em;
		background: var(--white);
		border: var(--border-thin);
		border-radius: var(--radius-pill);
		font-size: 0.7em;
		font-weight: 700;
	}

	.revealed .limit {
		opacity: 1;
	}

	.badge {
		position: absolute;
		top: -0.2em;
		right: -0.1em;
		padding: 0.05em 0.45em;
		background: var(--orange);
		border: var(--border-thin);
		border-radius: var(--radius-pill);
		box-shadow: var(--shadow-sm);
		font-size: 0.72em;
		font-weight: 700;
		transform: scale(0) rotate(-8deg);
		transition: transform 320ms var(--ease-spring);
	}

	.revealed .badge {
		transform: scale(1) rotate(6deg);
	}

	.names {
		display: flex;
		gap: 0.6em;
		padding: 0 0.3em;
	}

	.names span {
		display: flex;
		flex: 1;
		flex-direction: column;
		align-items: center;
		font-size: 0.7em;
		line-height: 1.15;
		opacity: 0;
		transition: opacity 200ms;
	}

	.names .on {
		opacity: 1;
	}

	.names b {
		font-size: 1.15em;
	}

	@media (prefers-reduced-motion: no-preference) {
		.shake {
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
