/** Coleções de figuras: cada uma é uma pasta com os SVGs e um `<coleção>.json`. */
export const FIGURA_COLLECTIONS = ['escudos', 'marcas', 'bandeiras', 'pokemon'] as const;

export type FiguraCollection = (typeof FIGURA_COLLECTIONS)[number];

export function isFiguraCollection(value: unknown): value is FiguraCollection {
	return FIGURA_COLLECTIONS.some((collection) => collection === value);
}

/** De onde veio a figura (Wikimedia Commons, ou o endereço do SVG fora dele). */
export interface FiguraSource {
	/** Título do arquivo no Commons, com "File:", ou o endereço do SVG. */
	file: string;
	/** Página do arquivo (no Commons, com licença e autoria). */
	url: string;
	license: string;
	author: string;
}

/** Uma figura pronta: o SVG `<id>.svg` da coleção tem a região da cor-alvo em `currentColor`. */
export interface Figura {
	/** kebab-case; nome do SVG. */
	id: string;
	name: string;
	/**
	 * Figuras do mesmo desenho com cores-alvo diferentes (a bandeira do Brasil com o verde, o amarelo ou o
	 * azul vazado): a partida nunca tem duas do mesmo grupo. Sem grupo, a figura é única.
	 */
	group?: string;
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
	const groupNames = new Map<string, string>();
	for (const figura of data) {
		if (seen.has(figura.id)) fail(`id duplicado: ${figura.id}.`);
		seen.add(figura.id);
		if (!HEX.test(figura.target)) fail(`${figura.id}: target inválido: ${figura.target}.`);
		if (!idsWithSvg.includes(figura.id)) fail(`${figura.id} sem SVG.`);
		if (figura.group !== undefined) {
			const name = groupNames.get(figura.group) ?? figura.name;
			if (name !== figura.name) fail(`grupo ${figura.group} com dois nomes: ${name} e ${figura.name}.`);
			groupNames.set(figura.group, name);
		}
	}
	return data;
}
