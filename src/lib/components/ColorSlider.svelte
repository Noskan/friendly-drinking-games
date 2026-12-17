<script lang="ts">
	interface Props {
		value: number;
		min: number;
		max: number;
		/** Passo do valor (arredondamento, setas do teclado). */
		step: number;
		/** Nome para leitor de tela. O rótulo visível fica com quem usa. */
		label: string;
		/** Valor falado pelo leitor de tela (ex.: "210 graus", "5 rodadas"). */
		valueText: string;
		/** `background` CSS da faixa (cor chapada ou o gradiente das barras de cor). */
		track: string;
		disabled?: boolean;
		onchange: (value: number) => void;
	}

	let { value, min, max, step, label, valueText, track, disabled = false, onchange }: Props = $props();

	let trackEl: HTMLDivElement | undefined = $state();

	const fraction = $derived(max > min ? (Math.min(max, Math.max(min, value)) - min) / (max - min) : 0);

	/** Arredonda ao passo e limita à faixa. `toFixed` tira o resíduo de ponto flutuante (0,1 + 0,2). */
	function normalize(raw: number): number {
		const snapped = min + Math.round((raw - min) / step) * step;
		return Math.min(max, Math.max(min, Number(snapped.toFixed(6))));
	}

	function set(raw: number) {
		const next = normalize(raw);
		if (next !== value) onchange(next);
	}

	function setFromPointer(event: PointerEvent) {
		if (!trackEl) return;
		const rect = trackEl.getBoundingClientRect();
		const t = rect.width > 0 ? (event.clientX - rect.left) / rect.width : 0;
		set(min + Math.min(1, Math.max(0, t)) * (max - min));
	}

	// Tocar em qualquer ponto já pula para lá; com a captura, o arraste segue mesmo fora da faixa.
	function onpointerdown(event: PointerEvent & { currentTarget: HTMLElement }) {
		if (disabled || (event.pointerType === 'mouse' && event.button !== 0)) return;
		event.currentTarget.setPointerCapture(event.pointerId);
		setFromPointer(event);
	}

	function onpointermove(event: PointerEvent & { currentTarget: HTMLElement }) {
		if (disabled || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
		setFromPointer(event);
	}

	function onkeydown(event: KeyboardEvent) {
		if (disabled) return;
		const keys: Record<string, number> = {
			ArrowRight: value + step,
			ArrowUp: value + step,
			ArrowLeft: value - step,
			ArrowDown: value - step,
			PageUp: value + step * 10,
			PageDown: value - step * 10,
			Home: min,
			End: max
		};
		const next = keys[event.key];
		if (next === undefined) return;
		event.preventDefault();
		set(next);
	}
</script>

<div
	class="slider"
	class:disabled
	role="slider"
	tabindex={disabled ? -1 : 0}
	aria-label={label}
	aria-valuemin={min}
	aria-valuemax={max}
	aria-valuenow={value}
	aria-valuetext={valueText}
	aria-disabled={disabled}
	{onpointerdown}
	{onpointermove}
	{onkeydown}
>
	<div class="track" bind:this={trackEl} style:background={track}>
		<span class="knob" style:left={`${fraction * 100}%`}></span>
	</div>
</div>

<style>
	/* A área de toque tem pelo menos --tap-size de altura; a faixa desenhada fica no meio. */
	.slider {
		--track-height: 2.5rem;
		padding-block: calc((var(--tap-size) - var(--track-height)) / 2);
		cursor: pointer;
		touch-action: none;
		user-select: none;
		-webkit-user-select: none;
	}

	.slider.disabled {
		cursor: default;
	}

	.track {
		position: relative;
		height: var(--track-height);
		border: var(--border);
		border-radius: var(--radius);
	}

	.knob {
		position: absolute;
		top: 50%;
		width: 1.875rem;
		height: 1.875rem;
		background: var(--white);
		border: var(--border);
		border-radius: var(--radius-pill);
		box-shadow: var(--shadow-sm);
		transform: translate(-50%, -50%);
		pointer-events: none;
	}

	.disabled .knob {
		background: var(--bg);
		box-shadow: none;
	}
</style>
