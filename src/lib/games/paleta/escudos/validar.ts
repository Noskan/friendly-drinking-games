/** De onde veio o escudo (Wikimedia Commons). */
export interface EscudoSource {
	/** Título do arquivo no Commons, com "File:". */
	file: string;
	/** Página do arquivo no Commons, com licença e autoria. */
	url: string;
	license: string;
	author: string;
}

/** Um escudo pronto: o SVG `<id>.svg` desta pasta tem a região da cor-alvo em `currentColor`. */
export interface Escudo {
	/** kebab-case; nome do SVG. */
	id: string;
	name: string;
	/** Gabarito: a cor que pinta a região vazada na revelação. `#rrggbb` minúsculo. */
	target: string;
	source: EscudoSource;
}

const HEX = /^#[0-9a-f]{6}$/;

/**
 * Valida `escudos.json` contra os SVGs que existem na pasta. Fica separado de `escudos.ts` para o
 * script `processar` usar a mesma checagem fora do Vite. Um throw aqui quebra o build.
 */
export function validateEscudos(data: Escudo[], idsWithSvg: readonly string[]): Escudo[] {
	const fail = (problem: string): never => {
		throw new Error(`paleta/escudos: ${problem}`);
	};
	if (data.length === 0) fail('lista vazia.');
	const seen = new Set<string>();
	for (const escudo of data) {
		if (seen.has(escudo.id)) fail(`id duplicado: ${escudo.id}.`);
		seen.add(escudo.id);
		if (!HEX.test(escudo.target)) fail(`${escudo.id}: target inválido: ${escudo.target}.`);
		if (!idsWithSvg.includes(escudo.id)) fail(`${escudo.id} sem SVG.`);
	}
	return data;
}
