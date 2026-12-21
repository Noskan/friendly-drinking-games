<script lang="ts">
	import type { Snippet } from 'svelte';
	import Button from '#lib/components/Button.svelte';
	import Card from '#lib/components/Card.svelte';
	import ColorSlider from '#lib/components/ColorSlider.svelte';
	import { HUE_TRACK, hsvToRgb8, rgb8ToCss } from './color.ts';
	import { SWATCHES } from './swatches.ts';
	import type { Hsv, PaletaModeId } from './types.ts';

	// Pintar: prévia do palpite, as três barras (matiz, saturação, brilho) e "Travar".
	interface Props {
		mode: PaletaModeId;
		item: unknown;
		/** Nome do time, da marca ou do país (modos de figura). */
		label: string | null;
		guess: Hsv;
		locked: boolean;
		/** Texto do botão depois de travar (ou do card, se o palpite já foi enviado). */
		lockText: string;
		/** Palpite enviado: no lugar do botão, um card verde com `lockText`. */
		confirmed?: boolean;
		onguess: (hsv: Hsv) => void;
		onlock: () => void;
		/** Em cima: barra de tempo ou dica. */
		top?: Snippet;
		/** Embaixo do botão (ex.: quem ainda falta travar). */
		below?: Snippet;
	}

	let { mode, item, label, guess, locked, lockText, confirmed = false, onguess, onlock, top, below }: Props =
		$props();

	const Swatch = $derived(SWATCHES[mode]);

	// Barras: matiz em graus, saturação e brilho em %. O palpite guarda s e v em 0–1.
	const hueValue = $derived(Math.min(359, Math.round(guess.h)));
	const satValue = $derived(Math.round(guess.s * 100));
	const briValue = $derived(Math.round(guess.v * 100));
	const hsvCss = (h: number, s: number, v: number) => rgb8ToCss(hsvToRgb8({ h, s, v }));
	const satTrack = $derived(
		`linear-gradient(to right, ${hsvCss(guess.h, 0, guess.v)}, ${hsvCss(guess.h, 1, guess.v)})`
	);
	const briTrack = $derived(
		`linear-gradient(to right, ${hsvCss(guess.h, guess.s, 0)}, ${hsvCss(guess.h, guess.s, 1)})`
	);
</script>

<section class="round">
	{@render top?.()}
	{#if label}
		<p class="round-label">{label}</p>
	{/if}
	<div class="fill preview">
		<Swatch color={rgb8ToCss(hsvToRgb8(guess))} {item} size="big" />
	</div>
	<div class="sliders">
		<div class="field">
			<p class="slider-label" aria-hidden="true">Matiz</p>
			<ColorSlider
				value={hueValue}
				min={0}
				max={359}
				step={1}
				label="Matiz"
				valueText={`${hueValue} graus`}
				track={HUE_TRACK}
				disabled={locked}
				onchange={(h) => onguess({ ...guess, h })}
			/>
		</div>
		<div class="field">
			<p class="slider-label" aria-hidden="true">Saturação</p>
			<ColorSlider
				value={satValue}
				min={0}
				max={100}
				step={1}
				label="Saturação"
				valueText={`${satValue}%`}
				track={satTrack}
				disabled={locked}
				onchange={(s) => onguess({ ...guess, s: s / 100 })}
			/>
		</div>
		<div class="field">
			<p class="slider-label" aria-hidden="true">Brilho</p>
			<ColorSlider
				value={briValue}
				min={0}
				max={100}
				step={1}
				label="Brilho"
				valueText={`${briValue}%`}
				track={briTrack}
				disabled={locked}
				onchange={(v) => onguess({ ...guess, v: v / 100 })}
			/>
		</div>
	</div>
	{#if confirmed}
		<div class="confirmed" role="status">
			<Card color="teal" padding="md">
				<p class="confirmed-text">{lockText}</p>
			</Card>
		</div>
	{:else}
		<Button block disabled={locked} onclick={onlock}>{locked ? lockText : 'Travar'}</Button>
	{/if}
	{@render below?.()}
</section>

<style>
	/* A tela ocupa a altura toda: a prévia cresce, o resto fica no tamanho natural. */
	.round {
		display: flex;
		flex: 1;
		flex-direction: column;
		gap: var(--space-4);
	}

	.fill {
		display: flex;
		flex: 1;
		min-height: 16rem;
	}

	/* A prévia do palpite cede espaço primeiro: barras e "Travar" precisam caber sem rolar. */
	.preview {
		min-height: 4rem;
	}

	.round-label {
		font-size: var(--text-xl);
		font-weight: 700;
		line-height: 1.1;
		text-align: center;
	}

	.field {
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
	}

	.sliders {
		display: flex;
		flex-direction: column;
		gap: var(--space-1);
	}

	.slider-label {
		font-size: var(--text-sm);
		font-weight: 500;
	}

	/* Mesma altura do botão que ele substitui: a prévia não pula quando trava. */
	.confirmed {
		display: grid;
		min-height: var(--tap-size);
	}

	.confirmed-text {
		font-weight: 700;
		text-align: center;
	}

	/* Celular baixo (ex.: iPhone SE com as barras do navegador): ajuste inteiro na tela, sem rolar. */
	@media (max-height: 700px) {
		.round {
			gap: var(--space-2);
		}

		.sliders .field {
			gap: var(--space-1);
		}

		.slider-label {
			line-height: 1.2;
		}

		.round-label {
			font-size: var(--text-lg);
		}
	}
</style>
