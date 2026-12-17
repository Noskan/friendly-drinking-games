// Escudos do modo Escudos do Paleta. Arquivos gerados por `npm run escudos:processar`; não edite
// escudos.json nem os SVGs à mão (a fonte é scripts/escudos/fontes.json).
// Só importe este arquivo quando houver escudos: com a lista vazia, a validação lança erro.
import rawData from './escudos.json';
import { validateEscudos, type Escudo } from './validar.ts';

export type { Escudo, EscudoSource } from './validar.ts';

/** SVGs carregados sob demanda, para o modo não baixar todos os escudos de uma vez. */
const svgLoaders = import.meta.glob<string>('./*.svg', { query: '?raw', import: 'default' });

function idFromPath(path: string): string {
	return path.slice('./'.length, -'.svg'.length);
}

const loaderById = new Map(
	Object.entries(svgLoaders).map(([path, load]) => [idFromPath(path), load])
);

export const escudos: Escudo[] = validateEscudos(rawData, [...loaderById.keys()]);

/** Texto do SVG do escudo, para pôr inline e pintar com `color`. */
export function loadEscudoSvg(id: string): Promise<string> {
	const load = loaderById.get(id);
	if (!load) return Promise.reject(new Error(`paleta/escudos: escudo inexistente: ${id}`));
	return load();
}
