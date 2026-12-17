/** Coleções de figuras: cada uma é uma pasta com os SVGs e um `<coleção>.json`. */
export type FiguraCollection = 'escudos' | 'marcas';

/** De onde veio a figura (Wikimedia Commons). */
export interface FiguraSource {
	/** Título do arquivo no Commons, com "File:". */
	file: string;
	/** Página do arquivo no Commons, com licença e autoria. */
	url: string;
	license: string;
	author: string;
}

/** Uma figura pronta: o SVG `<id>.svg` da coleção tem a região da cor-alvo em `currentColor`. */
export interface Figura {
	/** kebab-case; nome do SVG. */
	id: string;
	name: string;
	/** Gabarito: a cor que pinta a região vazada na revelação. `#rrggbb` minúsculo. */
	target: string;
	source: FiguraSource;
}

const HEX = /^#[0-9a-f]{6}$/;

/**
 * Valida o JSON de uma coleção contra os SVGs que existem na pasta. Fica separado de `figuras.ts`
 * para o script `processar` usar a mesma checagem fora do Vite. Um throw aqui quebra o build.
 */
export function validateFiguras(
	collection: FiguraCollection,
	data: Figura[],
	idsWithSvg: readonly string[]
): Figura[] {
	const fail = (problem: string): never => {
		throw new Error(`paleta/${collection}: ${problem}`);
	};
	if (data.length === 0) fail('lista vazia.');
	const seen = new Set<string>();
	for (const figura of data) {
		if (seen.has(figura.id)) fail(`id duplicado: ${figura.id}.`);
		seen.add(figura.id);
		if (!HEX.test(figura.target)) fail(`${figura.id}: target inválido: ${figura.target}.`);
		if (!idsWithSvg.includes(figura.id)) fail(`${figura.id} sem SVG.`);
	}
	return data;
}
