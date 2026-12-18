<script lang="ts">
	import type { Snippet } from 'svelte';
	import ColorSlider from '#lib/components/ColorSlider.svelte';
	import { MODES } from './catalog.ts';
	import { HUE_TRACK } from './color.ts';
	import { pickDemo } from './demo.ts';
	import ModeDemo from './ModeDemo.svelte';
	import { MIN_ROUNDS } from './modes.ts';
	import { preloadItems, SWATCHES } from './swatches.ts';
	import type { PaletaModeId } from './types.ts';
	import { listItem } from '#lib/utils/motion.ts';

	// Escolha de modo (cards com a prévia no escolhido) e de rodadas. Usada no jogo sozinho e na espera da
	// sala (onde o anfitrião ainda escolhe os tempos, em `extra`).
	interface Props {
		mode: PaletaModeId;
		rounds: number;
		onmode: (id: PaletaModeId) => void;
		onrounds: (n: number) => void;
		/** Controles depois das rodadas (tempos da sala). */
		extra?: Snippet;
	}

	let { mode, rounds, onmode, onrounds, extra }: Props = $props();

	const maxRounds = $derived(MODES.find((m) => m.id === mode)?.maxRounds ?? MIN_ROUNDS);

	/** Prévia de cada modo: um exemplo sorteado a cada vez que a escolha aparece. */
	const demos = new Map(MODES.map((m) => [m.id, pickDemo(m, Math.random)]));
	$effect(() => {
		for (const [id, demo] of demos) preloadItems(id, [demo.item]);
	});

	const roundsText = (n: number) => `${n} rodadas`;
</script>

<div class="picker">
	<fieldset class="modes">
		<legend class="label">Modo</legend>
		{#each MODES as m (m.id)}
			{@const selected = mode === m.id}
			{@const demo = demos.get(m.id)}
			<div class={['mode', { selected }]}>
				<label class="mode-choice">
					<input
						class="visually-hidden"
						type="radio"
						name="paleta-mode"
						value={m.id}
						checked={selected}
						onchange={() => onmode(m.id)}
					/>
					<span class="mode-dot" aria-hidden="true"></span>
					<span class="mode-text">
						<span class="mode-name">{m.name}</span>
						<span class="mode-blurb">{m.blurb}</span>
					</span>
				</label>
				{#if selected && demo}
					<div class="mode-demo" transition:listItem>
						<ModeDemo swatch={SWATCHES[m.id]} {demo} />
					</div>
				{/if}
			</div>
		{/each}
	</fieldset>
	<div class="field">
		<p class="label" aria-hidden="true">Rodadas</p>
		<p class="big">{roundsText(rounds)}</p>
		<ColorSlider
			value={rounds}
			min={MIN_ROUNDS}
			max={maxRounds}
			step={1}
			label="Rodadas"
			valueText={roundsText(rounds)}
			track={HUE_TRACK}
			onchange={onrounds}
		/>
	</div>
	{@render extra?.()}
</div>

<style>
	.picker {
		display: flex;
		flex-direction: column;
		gap: var(--space-5);
	}

	.field {
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
	}

	.label {
		font-size: var(--text-sm);
		font-weight: 700;
		text-transform: uppercase;
		letter-spacing: 0.06em;
	}

	.big {
		font-size: var(--text-2xl);
		font-weight: 700;
		line-height: 1.1;
		text-wrap: balance;
	}

	/* Escolha de modo: cards com cara de botão; o escolhido fica amarelo e com a bolinha cheia. */
	.modes {
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
		margin: 0;
		padding: 0;
		border: 0;
	}

	.modes legend {
		margin-bottom: var(--space-2);
		padding: 0;
	}

	.mode {
		--dot-size: 1.25rem;
		background: var(--white);
		border: var(--border);
		border-radius: var(--radius);
		box-shadow: var(--shadow-sm);
	}

	.mode-choice {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		min-height: var(--tap-size);
		padding: var(--space-3) var(--space-4);
		cursor: pointer;
	}

	/* Prévia só no modo escolhido, alinhada ao texto. O espaço fica no padding para o slide levar junto. */
	.mode-demo {
		padding: 0 var(--space-4) var(--space-4) calc(var(--space-4) + var(--dot-size) + var(--space-3));
	}

	.mode.selected {
		background: var(--yellow);
	}

	.mode:has(input:focus-visible) {
		outline: 3px solid var(--ink);
		outline-offset: 3px;
	}

	.mode-dot {
		flex-shrink: 0;
		width: var(--dot-size);
		height: var(--dot-size);
		background: var(--white);
		border: var(--border-thin);
		border-radius: var(--radius-pill);
	}

	.selected .mode-dot {
		background: var(--ink);
		box-shadow: inset 0 0 0 3px var(--white);
	}

	.mode-text {
		display: flex;
		flex-direction: column;
	}

	.mode-name {
		font-size: var(--text-lg);
		font-weight: 700;
	}

	.mode-blurb {
		font-size: var(--text-sm);
		font-weight: 500;
	}

	@media (hover: hover) and (prefers-reduced-motion: no-preference) {
		.mode {
			transition:
				transform 150ms ease-out,
				box-shadow 150ms ease-out;
		}

		.mode:hover {
			transform: translate(-1px, -1px);
			box-shadow: var(--shadow-md);
		}
	}
</style>
