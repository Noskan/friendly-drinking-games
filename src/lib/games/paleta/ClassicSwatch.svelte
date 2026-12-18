<script lang="ts">
	import type { SwatchProps } from './swatches.ts';

	// Modo clássico: a cor é um bloco chapado. (O Escudos vai desenhar um SVG com currentColor.)
	let { color, size, children }: SwatchProps = $props();
</script>

<div class={['swatch', size]} style:background={color}>
	{@render children?.()}
</div>

<style>
	.big {
		display: flex;
		flex: 1;
		align-items: flex-start;
		justify-content: center;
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

	.demo {
		width: 100%;
		height: 100%;
		border: var(--border-thin);
		border-radius: var(--radius-sm);
	}

	.tile {
		width: 100%;
		height: 100%;
	}
</style>
