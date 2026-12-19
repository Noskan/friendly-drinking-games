<script lang="ts">
	import type { PreviewProps } from '#lib/types.ts';
	import { createPreviewClock } from '#lib/utils/previewClock.svelte.ts';
	import { stateAt } from '#lib/utils/scene.ts';
	import { SINTONIA_PREVIEW, sintoniaPreviewScript } from './preview.ts';
	import { BAND_2, BAND_3, BAND_4, bandRange } from './rules.ts';

	// Prévia do Sintonia na home (decorativa). Parada, mostra o espectro, a dica da guia, as faixas
	// reveladas e o acerto no centro com "+4 pts".
	let { playing }: PreviewProps = $props();

	const { left, right, clue, target, guesses, bullseye } = SINTONIA_PREVIEW;
	const hitValue = guesses[bullseye].value;
	const b2 = bandRange(target, BAND_2);
	const b3 = bandRange(target, BAND_3);
	const b4 = bandRange(target, BAND_4);

	const clock = createPreviewClock(() => playing);
	const scene = $derived(
		clock.running ? stateAt(sintoniaPreviewScript, clock.elapsed) : sintoniaPreviewScript.final
	);
</script>

<div
	class={[
		'preview',
		{ hidden: scene.hidden, guesses: scene.guesses, bands: scene.bands, scored: scene.score }
	]}
	aria-hidden="true"
>
	<div class="top">
		<span class="clue">Guia: {clue}</span>
	</div>
	<div class="poles">
		<span>← {left}</span>
		<span>{right} →</span>
	</div>
	<div class="bar-stage">
		<div class="track">
			<div class="zone-layer">
				<span
					class="band b2"
					style:left={`${b2.start}%`}
					style:width={`${b2.end - b2.start}%`}
				></span>
				<span
					class="band b3"
					style:left={`${b3.start}%`}
					style:width={`${b3.end - b3.start}%`}
				></span>
				<span
					class="band b4"
					style:left={`${b4.start}%`}
					style:width={`${b4.end - b4.start}%`}
				></span>
			</div>
		</div>
		{#each guesses as guess, i (guess.name)}
			<div
				class={['mark', { hit: i === bullseye }]}
				style:left={`${guess.value}%`}
				style:--i={i}
			>
				<span class="name">{guess.name}</span>
				<span class="dot"></span>
			</div>
		{/each}
		<span class="badge" style:left={`${hitValue}%`}>+4 pts</span>
	</div>
</div>

<style>
	/* Medidas em em: a cena acompanha o tamanho da telinha. */
	.preview {
		display: flex;
		flex-direction: column;
		gap: 0.3em;
		width: 100%;
		height: 100%;
		transition: opacity 280ms;
	}

	.hidden {
		opacity: 0;
	}

	.top {
		display: flex;
		justify-content: center;
	}

	.clue {
		padding: 0.1em 0.55em;
		background: var(--yellow);
		border: var(--border-thin);
		border-radius: var(--radius-pill);
		font-size: 0.78em;
		font-weight: 700;
		line-height: 1.3;
		white-space: nowrap;
	}

	.poles {
		display: flex;
		justify-content: space-between;
		padding-inline: 0.15em;
		font-size: 0.72em;
		font-weight: 700;
		line-height: 1.1;
	}

	.bar-stage {
		--y: 56%;
		position: relative;
		flex: 1;
		min-height: 0;
		margin: 0 0.25em;
	}

	.track {
		position: absolute;
		top: var(--y);
		right: 0;
		left: 0;
		height: 1.15em;
		overflow: hidden;
		background: var(--white);
		border: var(--border-thin);
		border-radius: var(--radius-sm);
		translate: 0 -50%;
	}

	.zone-layer {
		position: absolute;
		inset: 0;
		opacity: 0;
		scale: 1 0;
		transform-origin: center;
	}

	.bands .zone-layer {
		opacity: 1;
		scale: 1;
		transition:
			opacity 180ms,
			scale 360ms var(--ease-spring);
	}

	.band {
		position: absolute;
		top: 0;
		bottom: 0;
		border-inline: 1.5px solid var(--ink);
	}

	.b2 {
		background: var(--blue);
	}

	.b3 {
		background: var(--yellow);
	}

	.b4 {
		background: var(--teal);
	}

	.mark {
		position: absolute;
		top: var(--y);
		display: flex;
		flex-direction: column;
		align-items: center;
		scale: 0;
		translate: -50% calc(-100% + 0.35em);
		transform-origin: 50% calc(100% - 0.35em);
	}

	.guesses .mark {
		scale: 1;
		transition: scale 360ms var(--ease-spring) calc(var(--i) * 110ms);
	}

	.name {
		margin-bottom: 0.15em;
		font-size: 0.7em;
		font-weight: 700;
		line-height: 1.1;
	}

	.dot {
		width: 0.75em;
		height: 0.75em;
		background: var(--white);
		border: var(--border-thin);
		border-radius: 50%;
	}

	.scored .hit .dot {
		background: var(--teal);
	}

	.badge {
		position: absolute;
		top: calc(var(--y) + 0.75em);
		padding: 0.05em 0.45em;
		background: var(--teal);
		border: var(--border-thin);
		border-radius: var(--radius-pill);
		box-shadow: var(--shadow-sm);
		font-size: 0.72em;
		font-weight: 700;
		white-space: nowrap;
		transform: translateX(-50%) scale(0) rotate(-8deg);
	}

	.scored .badge {
		transform: translateX(-50%) scale(1) rotate(-4deg);
		transition: transform 320ms var(--ease-spring) 100ms;
	}
</style>
