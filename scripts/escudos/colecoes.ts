import type { FiguraCollection } from '../../src/lib/games/paleta/validarFiguras.ts';
import type { UrlCredit } from './endereco.ts';

/** Onde ficam a curadoria e a saída de uma coleção de figuras. */
export interface Collection {
	name: FiguraCollection;
	/** Título da folha de conferência. */
	title: string;
	/** Pasta com `fontes.json`, `originais/` e `conferencia.html`. */
	dataDir: URL;
	/** Pasta do jogo que recebe os SVGs e `<name>.json`. */
	outDir: URL;
	/** Licença e autoria das fontes com `url` (o Commons informa as dos seus arquivos). */
	credit?: UrlCredit;
}

const gameDir = new URL('../../src/lib/games/paleta/', import.meta.url);

const COLLECTIONS: readonly Collection[] = [
	{
		name: 'escudos',
		title: 'Escudos',
		dataDir: new URL('./', import.meta.url),
		outDir: new URL('escudos/', gameDir)
	},
	{
		name: 'marcas',
		title: 'Marcas',
		dataDir: new URL('../marcas/', import.meta.url),
		outDir: new URL('marcas/', gameDir)
	},
	{
		name: 'bandeiras',
		title: 'Bandeiras',
		dataDir: new URL('../bandeiras/', import.meta.url),
		outDir: new URL('bandeiras/', gameDir)
	},
	{
		name: 'pokemon',
		title: 'Pokémon',
		dataDir: new URL('../pokemon/', import.meta.url),
		outDir: new URL('pokemon/', gameDir),
		credit: {
			license: '© The Pokémon Company',
			author: 'Pokémon Dream World, via PokeAPI/sprites'
		}
	}
];

/** Coleção pelo nome passado na linha de comando. Lança se faltar ou não existir. */
export function getCollection(name: string | undefined): Collection {
	const collection = COLLECTIONS.find((c) => c.name === name);
	if (!collection) {
		const names = new Intl.ListFormat('pt-BR', { type: 'disjunction' }).format(COLLECTIONS.map((c) => c.name));
		throw new Error(`diga a coleção: ${names} (veio: ${name ?? 'nada'}).`);
	}
	return collection;
}
