<script lang="ts">
	import {
		BAND_2,
		BAND_3,
		BAND_4,
		MAX_VALUE,
		MIN_VALUE,
		bandRange,
		clampGuess,
		layoutPins
	} from './rules.ts';
	import type { SintoniaGuessEntry } from './types.ts';

	interface Props {
		left: string;
		right: string;
		/** Posição do alvo (4–96): quando informada, mostra as faixas coloridas (guia ou revelação). */
		target?: number | null;
		/** Barra deslizante interativa para quem está chutando. */
		interactive?: boolean;
		/** Valor atual do ponteiro (0–100) no modo interativo ou travado. */
		value?: number | null;
		/** Chute já travado: mostra a marca fixa na barra sem deixar arrastar. */
		locked?: boolean;
		/** Pinos da revelação, já ordenados do mais perto ao mais longe. */
		entries?: readonly SintoniaGuessEntry[];
		/** Id do jogador atual, para destacar o próprio pino na revelação. */
		meId?: string | null;
		onchange?: (value: number) => void;
	}

	let {
		left,
		right,
		target = null,
		interactive = false,
		value = null,
		locked = false,
		entries = [],
		meId = null,
		onchange
	}: Props = $props();

	let trackEl: HTMLDivElement | undefined = $state();

	const bands = $derived.by(() => {
		if (target === null) return null;
		const b2 = bandRange(target, BAND_2);
		const b3 = bandRange(target, BAND_3);
		const b4 = bandRange(target, BAND_4);
		return {
			b2,
			b3,
			b4,
			// Rótulos laterais "3" e "2" só aparecem se a asa não ficou espremida na ponta.
			left3Center: b3.start <= b4.start - 4 ? (b3.start + b4.start) / 2 : null,
			right3Center: b3.end >= b4.end + 4 ? (b4.end + b3.end) / 2 : null,
			left2Center: b2.start <= b3.start - 4 ? (b2.start + b3.start) / 2 : null,
			right2Center: b2.end >= b3.end + 4 ? (b3.end + b2.end) / 2 : null
		};
	});

	const pinLayout = $derived(layoutPins(entries));

	const currentValue = $derived(value === null ? 50 : clampGuess(value));

	const valueText = $derived.by(() => {
		if (currentValue <= 15) return `Bem perto de ${left} (${currentValue}%)`;
		if (currentValue <= 40) return `Mais pra ${left} (${currentValue}%)`;
		if (currentValue < 60) return `No meio entre ${left} e ${right} (${currentValue}%)`;
		if (currentValue < 85) return `Mais pra ${right} (${currentValue}%)`;
		return `Bem perto de ${right} (${currentValue}%)`;
	});

	function set(raw: number) {
		if (!interactive || locked || !onchange) return;
		const next = clampGuess(raw);
		if (next !== currentValue) onchange(next);
	}

	function setFromPointer(event: PointerEvent) {
		if (!trackEl) return;
		const rect = trackEl.getBoundingClientRect();
		const t = rect.width > 0 ? (event.clientX - rect.left) / rect.width : 0.5;
		set(MIN_VALUE + Math.min(1, Math.max(0, t)) * (MAX_VALUE - MIN_VALUE));
	}

	function onpointerdown(event: PointerEvent & { currentTarget: HTMLElement }) {
		if (!interactive || locked || (event.pointerType === 'mouse' && event.button !== 0)) return;
		event.currentTarget.setPointerCapture(event.pointerId);
		setFromPointer(event);
	}

	function onpointermove(event: PointerEvent & { currentTarget: HTMLElement }) {
		if (!interactive || locked || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
		setFromPointer(event);
	}

	function onkeydown(event: KeyboardEvent) {
		if (!interactive || locked) return;
		const keys: Record<string, number> = {
			ArrowRight: currentValue + 1,
			ArrowUp: currentValue + 1,
			ArrowLeft: currentValue - 1,
			ArrowDown: currentValue - 1,
			PageUp: currentValue + 10,
			PageDown: currentValue - 10,
			Home: MIN_VALUE,
			End: MAX_VALUE
		};
		const next = keys[event.key];
		if (next === undefined) return;
		event.preventDefault();
		set(next);
	}

	function pinColor(points: 0 | 2 | 3 | 4, isMe: boolean): string {
		if (isMe) return 'var(--pink)';
		switch (points) {
			case 4:
				return 'var(--teal)';
			case 3:
				return 'var(--yellow)';
			case 2:
				return 'var(--blue)';
			default:
				return 'var(--white)';
		}
	}
</script>

<div class="spectrum">
	<div class="poles">
		<span class="pole left"><span class="arrow" aria-hidden="true">←</span> {left}</span>
		<span class="pole right">{right} <span class="arrow" aria-hidden="true">→</span></span>
	</div>

	{#if pinLayout.pins.length > 0}
		<div class="pin-stage" style:--tiers={pinLayout.tiers} aria-hidden="true">
			{#each pinLayout.pins as pin (pin.id)}
				{@const isMe = pin.id === meId}
				<div class={['pin', { me: isMe }]} style:left={`${pin.guess}%`} style:--tier={pin.tier}>
					<span class="pin-badge" style:background={pinColor(pin.points, isMe)}>{pin.rank}</span>
					<span class="pin-stem"></span>
				</div>
			{/each}
		</div>
	{/if}

	{#if interactive}
		<div
			class={['control', { locked }]}
			role="slider"
			tabindex={locked ? -1 : 0}
			aria-label={`Posição entre ${left} e ${right}`}
			aria-valuemin={MIN_VALUE}
			aria-valuemax={MAX_VALUE}
			aria-valuenow={currentValue}
			aria-valuetext={valueText}
			aria-disabled={locked}
			{onpointerdown}
			{onpointermove}
			{onkeydown}
		>
			<div class="track" bind:this={trackEl}>
				<div class="bands" aria-hidden="true">
					<span class="tick" style:left="25%"></span>
					<span class="tick mid" style:left="50%"></span>
					<span class="tick" style:left="75%"></span>
				</div>
				<span class={['knob', { locked }]} style:left={`${currentValue}%`} aria-hidden="true"></span>
			</div>
		</div>
	{:else}
		<div class="track-wrap" aria-hidden="true">
			<div class="track">
				<div class="bands">
					{#if bands}
						<span
							class="band b2"
							style:left={`${bands.b2.start}%`}
							style:width={`${bands.b2.end - bands.b2.start}%`}
						></span>
						<span
							class="band b3"
							style:left={`${bands.b3.start}%`}
							style:width={`${bands.b3.end - bands.b3.start}%`}
						></span>
						<span
							class="band b4"
							style:left={`${bands.b4.start}%`}
							style:width={`${bands.b4.end - bands.b4.start}%`}
						></span>
						{#if bands.left2Center !== null}
							<span class="band-num" style:left={`${bands.left2Center}%`}>2</span>
						{/if}
						{#if bands.left3Center !== null}
							<span class="band-num" style:left={`${bands.left3Center}%`}>3</span>
						{/if}
						<span class="band-num center" style:left={`${target}%`}>4</span>
						{#if bands.right3Center !== null}
							<span class="band-num" style:left={`${bands.right3Center}%`}>3</span>
						{/if}
						{#if bands.right2Center !== null}
							<span class="band-num" style:left={`${bands.right2Center}%`}>2</span>
						{/if}
					{:else}
						<span class="tick" style:left="25%"></span>
						<span class="tick mid" style:left="50%"></span>
						<span class="tick" style:left="75%"></span>
					{/if}
					{#each pinLayout.pins as pin (pin.id)}
						<span class={['reveal-mark', { me: pin.id === meId }]} style:left={`${pin.guess}%`}></span>
					{/each}
				</div>
				{#if locked && value !== null}
					<span class="knob locked" style:left={`${currentValue}%`}></span>
				{/if}
			</div>
		</div>
	{/if}
</div>

<style>
	.spectrum {
		--inset: 0.75rem;
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
	}

	.poles {
		display: flex;
		justify-content: space-between;
		align-items: flex-end;
		gap: var(--space-3);
	}

	.pole {
		max-width: 48%;
		font-size: var(--text-base);
		font-weight: 700;
		line-height: 1.15;
		text-wrap: balance;
	}

	.pole.right {
		text-align: right;
	}

	.arrow {
		display: inline-block;
	}

	/* Palco dos pinos numerados na revelação: cresce com o número de níveis (tiers) sem sobrepor bolinhas. */
	.pin-stage {
		position: relative;
		height: calc(var(--tiers) * 1.95rem + 0.5rem);
		margin-inline: var(--inset);
		margin-bottom: calc(var(--space-2) * -1);
	}

	.pin {
		position: absolute;
		bottom: 0;
		z-index: 1;
		display: flex;
		flex-direction: column;
		align-items: center;
		transform: translateX(-50%);
	}

	.pin.me {
		z-index: 3;
	}

	.pin-badge {
		display: grid;
		place-items: center;
		width: 1.65rem;
		height: 1.65rem;
		border: var(--border-thin);
		border-radius: var(--radius-pill);
		font-size: var(--text-sm);
		font-weight: 700;
		line-height: 1;
		font-variant-numeric: tabular-nums;
	}

	.pin.me .pin-badge {
		border: var(--border);
		box-shadow: var(--shadow-sm);
	}

	.pin-stem {
		width: 2px;
		height: calc(var(--tier) * 1.95rem + 0.45rem);
		background: var(--ink);
	}

	.pin.me .pin-stem {
		width: 3px;
	}

	.control {
		padding-inline: var(--inset);
		padding-block: 0.35rem;
		cursor: pointer;
		touch-action: none;
		user-select: none;
		-webkit-user-select: none;
	}

	.control.locked {
		cursor: default;
	}

	.track-wrap {
		padding-inline: var(--inset);
	}

	.track {
		position: relative;
		height: 3.25rem;
		background: var(--white);
		border: var(--border);
		border-radius: var(--radius);
		box-shadow: var(--shadow-sm);
	}

	.bands {
		position: absolute;
		inset: 0;
		overflow: hidden;
		border-radius: calc(var(--radius) - 3px);
	}

	.band {
		position: absolute;
		top: 0;
		bottom: 0;
		border-inline: var(--border-thin);
	}

	.band.b2 {
		background: var(--blue);
	}

	.band.b3 {
		background: var(--yellow);
	}

	.band.b4 {
		background: var(--teal);
	}

	.band-num {
		position: absolute;
		top: 50%;
		font-size: var(--text-sm);
		font-weight: 700;
		line-height: 1;
		font-variant-numeric: tabular-nums;
		transform: translate(-50%, -50%);
		pointer-events: none;
	}

	.band-num.center {
		font-size: var(--text-base);
	}

	/* Marcações discretas na barra em branco para ajudar quem chuta a localizar meio e quartos. */
	.tick {
		position: absolute;
		top: 0;
		bottom: 0;
		width: 2px;
		background: var(--bg);
		transform: translateX(-50%);
	}

	.tick::before,
	.tick::after {
		content: '';
		position: absolute;
		left: 0;
		width: 2px;
		height: 0.45rem;
		background: var(--ink);
	}

	.tick::before {
		top: 0;
	}

	.tick::after {
		bottom: 0;
	}

	.tick.mid::before,
	.tick.mid::after {
		height: 0.7rem;
	}

	.reveal-mark {
		position: absolute;
		top: 0;
		bottom: 0;
		width: 2px;
		background: var(--ink);
		transform: translateX(-50%);
	}

	.reveal-mark.me {
		width: 4px;
		background: var(--pink);
		border-inline: 1px solid var(--ink);
	}

	.knob {
		position: absolute;
		top: 50%;
		width: 1.5rem;
		height: 3.85rem;
		background: var(--pink);
		border: var(--border);
		border-radius: var(--radius-sm);
		box-shadow: var(--shadow-sm);
		transform: translate(-50%, -50%);
		pointer-events: none;
	}

	.knob::after {
		content: '';
		position: absolute;
		top: 0.45rem;
		bottom: 0.45rem;
		left: 50%;
		width: 2px;
		background: var(--ink);
		transform: translateX(-50%);
	}

	.knob.locked {
		background: var(--teal);
		box-shadow: none;
	}
</style>
