<script lang="ts">
	import Card from '#lib/components/Card.svelte';
	import Chip from '#lib/components/Chip.svelte';
	import type { AccentColor } from '#lib/types.ts';
	import { rgb8ToCss } from './color.ts';
	import type { Highlight } from './highlights.ts';
	import { SWATCHES } from './swatches.ts';
	import { formatPoints } from './text.ts';
	import type { PaletaModeId } from './types.ts';

	// Card de destaques do resumo: a melhor e a pior nota de uma rodada. Cada linha é um botão que abre a
	// rodada maior, como as linhas do resumo.
	interface Props {
		mode: PaletaModeId;
		best: Highlight;
		worst: Highlight;
		onopen: (round: number) => void;
	}

	let { mode, best, worst, onopen }: Props = $props();

	const Swatch = $derived(SWATCHES[mode]);
	const rows = $derived<{ tag: string; color: AccentColor; entry: Highlight }[]>([
		{ tag: 'Melhor nota', color: 'teal', entry: best },
		{ tag: 'Pior nota', color: 'orange', entry: worst }
	]);

	/** Na sala, o nome em cima e a rodada embaixo; sozinho, a rodada em cima. */
	function lines(entry: Highlight): { main: string; sub: string } {
		const round = `Rodada ${entry.round + 1}`;
		const main = entry.name ?? round;
		const sub = [entry.name === null ? null : round, entry.label].filter((s) => s !== null).join(' · ');
		return { main, sub };
	}
</script>

<Card color="yellow" as="section">
	<h3 class="title">Destaques</h3>
	<ul class="list">
		{#each rows as { tag, color, entry } (tag)}
			{@const text = lines(entry)}
			<li>
				<button type="button" class="row" aria-haspopup="dialog" onclick={() => onopen(entry.round)}>
					<span class="mini-pair">
						<Swatch color={rgb8ToCss(entry.target)} item={entry.item} size="mini" />
						<Swatch color={rgb8ToCss(entry.guess)} item={entry.item} size="mini" />
					</span>
					<span class="text">
						<Chip {color}>{tag}</Chip>
						<span class="main">{text.main}</span>
						{#if text.sub}
							<span class="sub">{text.sub}</span>
						{/if}
					</span>
					<span class="score">{formatPoints(entry.score)}</span>
				</button>
			</li>
		{/each}
	</ul>
</Card>

<style>
	.title {
		font-size: var(--text-lg);
	}

	.list {
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
		margin: 0;
		padding: 0;
		list-style: none;
	}

	/* Mesmo botão com cara de card das linhas do resumo (RoundRow). */
	.row {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		width: 100%;
		min-height: var(--tap-size);
		padding: var(--space-3) var(--space-4);
		background: var(--white);
		border: var(--border);
		border-radius: var(--radius);
		box-shadow: var(--shadow-sm);
		color: var(--ink);
		text-align: left;
		cursor: pointer;
		touch-action: manipulation;
		transition:
			transform 120ms ease-out,
			box-shadow 120ms ease-out;
	}

	@media (hover: hover) {
		.row:hover {
			box-shadow: var(--shadow-md);
		}
	}

	.row:active {
		box-shadow: none;
	}

	@media (prefers-reduced-motion: no-preference) and (hover: hover) {
		.row:hover {
			transform: translate(-1px, -1px);
		}
	}

	@media (prefers-reduced-motion: no-preference) {
		.row:active {
			transform: translate(2px, 2px);
		}
	}

	@media (max-width: 22.5rem) {
		.row {
			gap: var(--space-2);
			padding-inline: var(--space-2);
		}
	}

	/* Par em miniatura: a cor de fundo vira a linha de 2px entre as duas. */
	.mini-pair {
		display: flex;
		flex-shrink: 0;
		gap: 2px;
		overflow: hidden;
		background: var(--ink);
		border: var(--border-thin);
		border-radius: var(--radius-sm);
	}

	.text {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: var(--space-1);
		min-width: 0;
	}

	.main {
		font-weight: 700;
		line-height: 1.2;
		overflow-wrap: anywhere;
	}

	.sub {
		color: var(--ink-soft);
		font-size: var(--text-sm);
		line-height: 1.2;
		overflow-wrap: anywhere;
	}

	.score {
		margin-left: auto;
		font-size: var(--text-lg);
		font-variant-numeric: tabular-nums;
		font-weight: 700;
	}
</style>
