<script module lang="ts">
	import { loadEscudoSvg } from './escudos/escudos.ts';

	/** Texto dos SVGs já baixados: a troca de tela desenha o escudo sem esperar. */
	const cache = new Map<string, string>();

	function load(id: string): Promise<string> {
		const hit = cache.get(id);
		if (hit !== undefined) return Promise.resolve(hit);
		return loadEscudoSvg(id).then((svg) => {
			cache.set(id, svg);
			return svg;
		});
	}

	function itemId(item: unknown): string | null {
		if (typeof item !== 'object' || item === null || !('id' in item)) return null;
		return typeof item.id === 'string' ? item.id : null;
	}

	/** Baixa os escudos das rodadas assim que a partida é sorteada. */
	export function preloadEscudos(items: readonly unknown[]) {
		for (const item of items) {
			const id = itemId(item);
			if (id) load(id).catch(() => {});
		}
	}
</script>

<script lang="ts">
	import { uniqueSvgIds } from './svgIds.ts';
	import type { SwatchProps } from './types.ts';

	// Modo Escudos: o escudo inline, com a região vazada (`currentColor`) pintada pela cor recebida.
	let { color, item, size, children }: SwatchProps = $props();

	const uid = $props.id();
	const id = $derived(itemId(item));
	let loaded = $state<{ id: string; svg: string } | null>(null);
	const raw = $derived(id === null ? null : (cache.get(id) ?? (loaded?.id === id ? loaded.svg : null)));
	const svg = $derived(raw === null ? null : uniqueSvgIds(raw, uid));

	$effect(() => {
		const current = id;
		if (current === null || cache.has(current)) return;
		let alive = true;
		load(current)
			.then((text) => {
				if (alive) loaded = { id: current, svg: text };
			})
			.catch(() => {});
		return () => {
			alive = false;
		};
	});
</script>

<div class={['escudo', size]} style:color>
	<div class="art" aria-hidden="true">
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
	.escudo {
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
</style>
