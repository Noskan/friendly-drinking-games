<script lang="ts">
	import type { Snippet } from 'svelte';
	import { rgb8ToCss } from './color.ts';
	import { SWATCHES } from './swatches.ts';
	import type { PaletaModeId, Rgb8 } from './types.ts';

	// Linha do resumo: número da rodada, a cor certa e a sua em miniatura, nome da figura e, no fim, a nota
	// (na sala, com a posição antes). É um botão que abre a rodada maior.
	interface Props {
		mode: PaletaModeId;
		number: number;
		target: Rgb8;
		guess: Rgb8;
		item: unknown;
		label: string | null;
		onclick: () => void;
		trailing: Snippet;
	}

	let { mode, number, target, guess, item, label, onclick, trailing }: Props = $props();

	const Swatch = $derived(SWATCHES[mode]);
</script>

<li>
	<button type="button" class="row" aria-haspopup="dialog" {onclick}>
		<span class="row-number">{number}</span>
		<span class="mini-pair">
			<Swatch color={rgb8ToCss(target)} {item} size="mini" />
			<Swatch color={rgb8ToCss(guess)} {item} size="mini" />
		</span>
		{#if label}
			<span class="row-label">{label}</span>
		{/if}
		<span class="row-trailing">{@render trailing()}</span>
	</button>
</li>

<style>
	/* Linha do resumo: botão com cara de card (mesmo hover/active do Button). Abre o dialog da rodada. */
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

	/* Nome comprido ("Costa do Marfim") quebra a linha em vez de ser cortado. */
	.row-label {
		font-weight: 500;
		line-height: 1.2;
		overflow-wrap: anywhere;
	}

	.row-number {
		min-width: 1.5rem;
		font-weight: 700;
	}

	/* Celular estreito: a linha aperta para o nome quebrar entre palavras, não no meio delas. */
	@media (max-width: 22.5rem) {
		.row {
			gap: var(--space-2);
			padding-inline: var(--space-2);
		}

		.row-number {
			min-width: 1.25rem;
		}

		.row-label {
			font-size: var(--text-sm);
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

	.row-trailing {
		margin-left: auto;
		font-size: var(--text-lg);
		font-variant-numeric: tabular-nums;
		font-weight: 700;
	}
</style>
