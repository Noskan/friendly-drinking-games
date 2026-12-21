<script module lang="ts">
	import { loadFiguraSvg } from './figuras.ts';
	import type { FiguraItem } from './types.ts';
	import { isFiguraCollection } from './validarFiguras.ts';

	/** Texto dos SVGs já baixados: a troca de tela desenha a figura sem esperar. */
	const cache = new Map<string, string>();

	/** Chave do cache: o mesmo id pode existir em duas coleções. */
	const keyOf = ({ collection, id }: FiguraItem) => `${collection}/${id}`;

	function load(figura: FiguraItem): Promise<string> {
		const key = keyOf(figura);
		const hit = cache.get(key);
		if (hit !== undefined) return Promise.resolve(hit);
		return loadFiguraSvg(figura.collection, figura.id).then((svg) => {
			cache.set(key, svg);
			return svg;
		});
	}

	function asFigura(item: unknown): FiguraItem | null {
		if (typeof item !== 'object' || item === null || !('id' in item) || !('collection' in item)) return null;
		const { collection, id } = item;
		if (typeof id !== 'string' || !isFiguraCollection(collection)) return null;
		return { collection, id };
	}

	/** Baixa as figuras das rodadas assim que a partida é sorteada. */
	export function preloadFiguras(items: readonly unknown[]) {
		for (const item of items) {
			const figura = asFigura(item);
			if (figura) load(figura).catch(() => {});
		}
	}
</script>

<script lang="ts">
	import { uniqueSvgIds } from './svgIds.ts';
	import type { SwatchProps } from './swatches.ts';
	import { viewBoxRatio } from './viewBox.ts';

	// Modos de figura (escudos, marcas, bandeiras e Pokémon): o SVG inline, com a região vazada (`currentColor`)
	// pintada pela cor recebida.
	let { color, item, size, children }: SwatchProps = $props();

	const uid = $props.id();
	const figura = $derived(asFigura(item));
	const key = $derived(figura && keyOf(figura));
	let loaded = $state<{ key: string; svg: string } | null>(null);
	const raw = $derived(key === null ? null : (cache.get(key) ?? (loaded?.key === key ? loaded.svg : null)));
	const svg = $derived(raw === null ? null : uniqueSvgIds(raw, uid));
	/** Só nas bandeiras: proporção do contorno, para o branco da borda não sumir no quadro branco. */
	const flagRatio = $derived(raw !== null && figura?.collection === 'bandeiras' ? viewBoxRatio(raw) : null);

	$effect(() => {
		const current = figura;
		if (current === null || cache.has(keyOf(current))) return;
		let alive = true;
		load(current)
			.then((text) => {
				if (alive) loaded = { key: keyOf(current), svg: text };
			})
			.catch(() => {});
		return () => {
			alive = false;
		};
	});
</script>

<div class={['figura', size]} style:color>
	<div class={['art', { flag: flagRatio !== null }]} style:--flag-ratio={flagRatio} aria-hidden="true">
		{#if svg}
			<!-- SVG gerado por scripts/escudos (lista branca de elementos, sem script nem link externo). -->
			{@html svg}
		{/if}
	</div>
	{#if children}
		<div class="over">{@render children()}</div>
	{/if}
</div>

<style>
	.figura {
		position: relative;
		background: var(--white);
	}

	.art {
		position: absolute;
		inset: var(--space-3);
	}

	.art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	/* A caixa do SVG fica do tamanho exato da bandeira (cabe na largura e na altura), e o contorno vai nela. */
	.flag {
		display: grid;
		place-items: center;
		container-type: size;
	}

	.flag :global(svg) {
		width: min(100cqw, 100cqh * var(--flag-ratio));
		height: auto;
		aspect-ratio: var(--flag-ratio);
		outline: var(--border-thin);
		/* Metade por cima da bandeira: sem fio branco entre as duas quando a medida cai no meio de um pixel. */
		outline-offset: -1px;
	}

	.over {
		position: relative;
		display: flex;
		justify-content: center;
	}

	.big {
		display: flex;
		flex: 1;
		flex-direction: column;
		width: 100%;
		height: 100%;
		min-height: 0;
		padding: var(--space-3);
		border: var(--border);
		border-radius: var(--radius);
		box-shadow: var(--shadow);
	}

	/* Sem borda própria: a linha do resumo põe a borda em volta do par. */
	.mini {
		width: 2.125rem;
		height: 1.875rem;
	}

	.mini .art {
		inset: 2px;
	}

	.demo {
		width: 100%;
		height: 100%;
		border: var(--border-thin);
		border-radius: var(--radius-sm);
	}

	.demo .art {
		inset: var(--space-1);
	}

	.tile {
		width: 100%;
		height: 100%;
	}

	.tile .art {
		inset: var(--space-1);
	}
</style>
