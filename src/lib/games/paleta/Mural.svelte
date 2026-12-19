<script lang="ts">
	import { rgb8ToCss } from './color.ts';
	import { SWATCHES } from './swatches.ts';
	import { formatPoints } from './text.ts';
	import type { PaletaModeId, Rgb8 } from './types.ts';

	// Mural de uma rodada da sala: a cor (ou a figura pintada) de cada um em miniatura, da mais perto à mais
	// longe. No resumo do fim, com a nota de cada um.
	interface Props {
		mode: PaletaModeId;
		item: unknown;
		/** Na ordem da posição. `score` null não mostra nota. */
		entries: readonly {
			id: string;
			name: string;
			guess: Rgb8;
			position: number;
			score: number | null;
			me: boolean;
		}[];
	}

	let { mode, item, entries }: Props = $props();

	const Swatch = $derived(SWATCHES[mode]);
	/** Com pouca gente sobra tela: miniaturas mais altas. */
	const size = $derived(entries.length <= 4 ? 'large' : entries.length <= 8 ? 'medium' : 'small');
</script>

<section class="mural">
	<h3>Da mais perto à mais longe</h3>
	<ol class={['tiles', size, { figures: item !== null }]}>
		{#each entries as entry (entry.id)}
			<li class={['tile', { first: entry.position === 1, me: entry.me }]}>
				<div class="swatch">
					<Swatch color={rgb8ToCss(entry.guess)} {item} size="tile" />
					<span class="position">{entry.position}º</span>
				</div>
				<p class="name">{entry.name}{#if entry.me}<span class="visually-hidden">&nbsp;(você)</span>{/if}</p>
				{#if entry.score !== null}
					<p class="score">{formatPoints(entry.score)}</p>
				{/if}
			</li>
		{/each}
	</ol>
</section>

<style>
	.mural {
		display: flex;
		flex-direction: column;
		gap: var(--space-1);
	}

	h3 {
		font-size: var(--text-sm);
		font-weight: 700;
	}

	.tiles {
		--tile-height: 1.875rem;
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: var(--space-2);
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.medium,
	.figures {
		--tile-height: 2.75rem;
	}

	.large {
		--tile-height: 4.5rem;
	}

	.swatch {
		position: relative;
		height: var(--tile-height);
		overflow: hidden;
		background: var(--white);
		border: var(--border-thin);
		border-radius: var(--radius-sm);
	}

	/* A figura cede a esquerda para a posição não cobrir o desenho. */
	.figures .swatch {
		padding-left: 1.125rem;
	}

	.me .swatch {
		border: var(--border);
		box-shadow: var(--shadow-sm);
	}

	.position {
		position: absolute;
		top: 2px;
		left: 2px;
		padding: 0 var(--space-1);
		background: var(--white);
		border-radius: var(--radius-pill);
		font-size: 0.75rem;
		font-variant-numeric: tabular-nums;
		font-weight: 700;
		line-height: 1.35;
	}

	.first .position {
		background: var(--yellow);
	}

	.name,
	.score {
		overflow: hidden;
		font-size: var(--text-sm);
		font-weight: 500;
		line-height: 1.3;
		text-align: center;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.score {
		font-variant-numeric: tabular-nums;
		font-weight: 700;
	}

	.me .name {
		font-weight: 700;
		text-decoration: underline;
		text-decoration-thickness: 2px;
		text-underline-offset: 2px;
	}
</style>
