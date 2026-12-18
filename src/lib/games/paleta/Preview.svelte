<script lang="ts">
	import type { PreviewProps } from '#lib/types.ts';
	import { createPreviewClock } from '#lib/utils/previewClock.svelte.ts';
	import { HUE_TRACK, hsvToRgb8, rgb8ToCss } from './color.ts';
	import { HUE_MAX } from './demo.ts';
	import {
		PALETA_PREVIEW_FINAL,
		PALETA_PREVIEW_SCORE,
		PALETA_PREVIEW_TARGET,
		paletaPreviewAt
	} from './preview.ts';

	// Prévia do Paleta na home (decorativa). Parada, mostra o resultado: o palpite perto do alvo, com a nota.
	let { playing }: PreviewProps = $props();

	const clock = createPreviewClock(() => playing);
	const scene = $derived(clock.running ? paletaPreviewAt(clock.elapsed) : PALETA_PREVIEW_FINAL);

	const targetCss = rgb8ToCss(hsvToRgb8(PALETA_PREVIEW_TARGET));
	const guessCss = $derived(rgb8ToCss(hsvToRgb8({ ...PALETA_PREVIEW_TARGET, h: scene.hue })));
</script>

<div class={['preview', { hit: scene.atStop }]} aria-hidden="true">
	<div class="colors">
		<div class="color">
			<span class="swatch" style:background={targetCss}></span>
			<span class="label">Alvo</span>
		</div>
		<div class="color">
			<span class="swatch" style:background={guessCss}></span>
			<span class="label">Você</span>
		</div>
		<span class="score">{PALETA_PREVIEW_SCORE}</span>
	</div>
	<div class="track" style:background={HUE_TRACK}>
		<span class="knob" style:left={`${(scene.hue / HUE_MAX) * 100}%`}></span>
	</div>
</div>

<style>
	/* Medidas em em: a cena acompanha o tamanho da telinha. */
	.preview {
		display: flex;
		flex-direction: column;
		gap: 0.6em;
		width: 100%;
		height: 100%;
	}

	/* As duas cores grandes, cada uma com metade da largura. */
	.colors {
		position: relative;
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 0.6em;
	}

	.color {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.15em;
	}

	.swatch {
		display: block;
		width: 100%;
		height: 3.9em;
		border: var(--border-thin);
		border-radius: var(--radius-sm);
	}

	.label {
		font-size: 0.75em;
		font-weight: 700;
		line-height: 1.2;
	}

	.score {
		position: absolute;
		top: -0.4em;
		right: -0.4em;
		padding: 0.15em 0.6em;
		background: var(--teal);
		border: var(--border-thin);
		border-radius: var(--radius-pill);
		box-shadow: var(--shadow-sm);
		font-size: 0.95em;
		font-weight: 700;
		transform: scale(0);
		transition: transform 300ms var(--ease-spring);
	}

	.hit .score {
		transform: scale(1) rotate(-4deg);
	}

	/* Mesma cara da barra de matiz do ajuste, em tamanho menor. */
	.track {
		position: relative;
		height: 1.5em;
		margin-top: auto;
		border: var(--border-thin);
		border-radius: var(--radius-sm);
	}

	.knob {
		position: absolute;
		top: 50%;
		width: 1.3em;
		height: 1.3em;
		background: var(--white);
		border: var(--border-thin);
		border-radius: var(--radius-pill);
		box-shadow: var(--shadow-sm);
		transform: translate(-50%, -50%);
	}
</style>
