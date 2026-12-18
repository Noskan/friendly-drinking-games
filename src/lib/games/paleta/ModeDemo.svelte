<script lang="ts">
	import type { Component } from 'svelte';
	import { prefersReducedMotion } from 'svelte/motion';
	import { HUE_TRACK, hsvToRgb8, rgb8ToCss } from './color.ts';
	import { demoHue, HUE_MAX, type DemoPick } from './demo.ts';
	import type { SwatchProps } from './swatches.ts';

	// Prévia do modo na tela de escolha: o desenho do modo com a barra de Matiz indo e voltando em loop.
	// Só visual: o card do modo é que se escolhe. Com movimento reduzido, fica parada na cor certa.
	interface Props {
		/** Desenho do modo, o mesmo da partida. */
		swatch: Component<SwatchProps>;
		demo: DemoPick;
	}

	let { swatch: Swatch, demo }: Props = $props();

	const animate = $derived(!prefersReducedMotion.current);
	let elapsed = $state(0);

	$effect(() => {
		if (!animate) return;
		elapsed = 0;
		let start: number | undefined;
		let frame = requestAnimationFrame(function loop(now) {
			start ??= now;
			elapsed = now - start;
			frame = requestAnimationFrame(loop);
		});
		return () => cancelAnimationFrame(frame);
	});

	const hue = $derived(animate ? demoHue(elapsed, demo.target.h) : Math.min(HUE_MAX, demo.target.h));
	const color = $derived(rgb8ToCss(hsvToRgb8({ ...demo.target, h: hue })));
</script>

<div class="demo" aria-hidden="true">
	<div class="thumb">
		<Swatch {color} item={demo.item} size="demo" />
	</div>
	<div class="track" style:background={HUE_TRACK}>
		<span class="knob" style:left={`${(hue / HUE_MAX) * 100}%`}></span>
	</div>
</div>

<style>
	.demo {
		display: flex;
		align-items: center;
		gap: var(--space-4);
	}

	.thumb {
		flex-shrink: 0;
		width: 4.5rem;
		height: 3.5rem;
	}

	/* Mesma cara da barra do ajuste, em tamanho menor. */
	.track {
		position: relative;
		flex: 1;
		height: 1.75rem;
		border: var(--border-thin);
		border-radius: var(--radius-sm);
	}

	.knob {
		position: absolute;
		top: 50%;
		width: 1.375rem;
		height: 1.375rem;
		background: var(--white);
		border: var(--border-thin);
		border-radius: var(--radius-pill);
		box-shadow: var(--shadow-sm);
		transform: translate(-50%, -50%);
	}
</style>
