// Desenho da cor de cada modo (só do site: importa componentes Svelte). O resto da tela é comum aos modos.
import type { Component, Snippet } from 'svelte';
import ClassicSwatch from './ClassicSwatch.svelte';
import FiguraSwatch, { preloadFiguras } from './FiguraSwatch.svelte';
import type { PaletaModeId } from './types.ts';

/** Props do componente que desenha a cor de um modo (prévia, memorização, resultado, resumo). */
export interface SwatchProps {
	/** Cor em CSS, de `rgb8ToCss`. */
	color: string;
	/** Dados extras da rodada (modos de figura: qual SVG). */
	item?: unknown;
	/**
	 * `big`: ocupa o espaço do pai. `mini`: pedaço do par na linha do resumo. `demo`: miniatura da prévia
	 * do modo, com borda fina, ocupando o espaço do pai. `tile`: quadrado do mural, sem borda (o mural põe).
	 */
	size: 'big' | 'mini' | 'demo' | 'tile';
	/** Conteúdo por cima da cor (ex.: Chip "Decore essa cor"). */
	children?: Snippet;
}

export const SWATCHES = {
	classico: ClassicSwatch,
	brasileirao: FiguraSwatch,
	marcas: FiguraSwatch,
	bandeiras: FiguraSwatch,
	pokemon: FiguraSwatch
} satisfies Record<PaletaModeId, Component<SwatchProps>>;

/** Modos que baixam o desenho de cada rodada: começa assim que se sabe o que vem. */
const PRELOADERS: Partial<Record<PaletaModeId, (items: readonly unknown[]) => void>> = {
	brasileirao: preloadFiguras,
	marcas: preloadFiguras,
	bandeiras: preloadFiguras,
	pokemon: preloadFiguras
};

export function preloadItems(mode: PaletaModeId, items: readonly unknown[]): void {
	PRELOADERS[mode]?.(items);
}
