<script lang="ts">
	import { rgb8ToCss } from './color.ts';
	import { SWATCHES } from './swatches.ts';
	import type { PaletaModeId, Rgb8 } from './types.ts';

	// Mural de uma rodada da sala: a cor (ou a figura pintada) de cada um, da mais perto à mais longe.
	interface Props {
		mode: PaletaModeId;
		item: unknown;
		/** Na ordem da posição. */
		entries: readonly { id: string; name: string; guess: Rgb8; position: number; me: boolean }[];
	}

	let { mode, item, entries }: Props = $props();

	const Swatch = $derived(SWATCHES[mode]);
	/** Com pouca gente sobra tela: quadrados mais altos. */
	const roomy = $derived(entries.length <= 6);
</script>

<ol class={['mural', { roomy, figures: item !== null }]}>
	{#each entries as entry (entry.id)}
		<li class={['tile', { first: entry.position === 1, me: entry.me }]}>
			<span class="position">{entry.position}º</span>
			<div class="swatch">
				<Swatch color={rgb8ToCss(entry.guess)} {item} size="tile" />
			</div>
			<p class="name">{entry.name}{entry.me ? ' (você)' : ''}</p>
		</li>
	{/each}
</ol>

<style>
	.mural {
		--tile-height: 3.25rem;
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: var(--space-2);
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.figures {
		--tile-height: 3.875rem;
	}

	.roomy {
		--tile-height: 5.5rem;
	}

	.tile {
		position: relative;
		display: flex;
		flex-direction: column;
		overflow: hidden;
		background: var(--white);
		border: var(--border-thin);
		border-radius: var(--radius);
	}

	.tile.me {
		border: var(--border);
		box-shadow: var(--shadow-sm);
	}

	/* Cresce se a linha for mais alta (a borda de quem vê é mais grossa), mas parte sempre da altura do mural. */
	.swatch {
		display: flex;
		flex: 1 0 auto;
		height: var(--tile-height);
		border-bottom: var(--border-thin);
	}

	.position {
		position: absolute;
		z-index: 1;
		top: var(--space-1);
		left: var(--space-1);
		padding: 0 var(--space-2);
		background: var(--white);
		border: var(--border-thin);
		border-radius: var(--radius-pill);
		font-size: var(--text-sm);
		font-variant-numeric: tabular-nums;
		font-weight: 700;
		line-height: 1.3;
	}

	.name {
		padding: 1px var(--space-2);
		overflow: hidden;
		font-size: var(--text-sm);
		font-weight: 500;
		text-align: center;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.me .name {
		font-weight: 700;
	}

	.first .name,
	.first .position {
		background: var(--yellow);
	}
</style>
