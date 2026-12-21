import { normalizeHex } from './cores.ts';

/** Uma das cores-alvo de uma fonte com `variants`. */
export interface SourceVariant {
	/** kebab-case; a figura se chama `<id da fonte>-<id da variante>`. */
	id: string;
	/** Hex do SVG normalizado que viram `currentColor`. */
	tones: string[];
	/** Gabarito, quando não for `tones[0]`. */
	target?: string;
}

/**
 * Uma entrada de `fontes.json`: qual arquivo é a figura (no Commons, ou por endereço fora dele) e qual cor vira
 * alvo. Tem `file` ou `url`, nunca os dois.
 */
export interface Source {
	/** kebab-case; vira o nome do SVG e o prefixo dos ids. */
	id: string;
	name: string;
	/** Título exato no Commons, com o prefixo "File:". */
	file?: string;
	/** Endereço https de um SVG fora do Commons (Pokémon: repositório de sprites do PokeAPI). */
	url?: string;
	/** Hex do SVG normalizado que viram `currentColor`. Vazio até a curadoria ou se houver `variants`. */
	tones: string[];
	/** Gabarito, quando não for `tones[0]`. */
	target?: string;
	/** No lugar de `tones`: cada cor vira uma figura, todas do mesmo grupo (bandeiras). */
	variants?: SourceVariant[];
	/** Motivo para a figura ficar fora do modo (ex.: só preto e branco). */
	excluded?: string;
}

/** Uma figura a gerar: a fonte inteira ou uma das suas cores. */
export interface SourceFigura {
	id: string;
	name: string;
	group?: string;
	tones: string[];
	target?: string;
}

/** Figuras que a fonte gera: uma por variante, ou ela mesma. */
export function expandSource({ id, name, tones, target, variants }: Source): SourceFigura[] {
	if (!variants) return [{ id, name, tones, ...(target && { target }) }];
	return variants.map((variant) => ({ ...variant, id: `${id}-${variant.id}`, name, group: id }));
}

/** De onde a fonte vem: o título no Commons ou o endereço. `meta.json` guarda isso em `file`. */
export function sourceOrigin(source: Source): string {
	const origin = source.file ?? source.url;
	if (!origin) throw new Error(`fontes.json: ${source.id}: sem file nem url.`);
	return origin;
}

/** O que se sabe do arquivo baixado (do Commons, ou da coleção quando veio por `url`). */
export interface OriginalMeta {
	/** Título no Commons ou, para fonte com `url`, o próprio endereço. */
	file: string;
	/** URL do SVG baixado. */
	url: string;
	/** Página do arquivo (no Commons, com licença e autoria). */
	pageUrl: string;
	sha1: string;
	timestamp: string;
	license: string;
	author: string;
}

/** `originais/meta.json`, por id. */
export type OriginalsMeta = Record<string, OriginalMeta>;

const KEBAB_CASE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const COMMONS_SVG = /^File:.+\.svg$/;
const HTTPS_SVG = /^https:\/\/[^\s?#]+\.svg$/;

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

type Fail = (problem: string) => never;

function parseTones(tones: unknown, fail: Fail): string[] {
	if (!Array.isArray(tones)) return fail('tones tem que ser uma lista.');
	return (tones as unknown[]).map((tone) => {
		const hex = typeof tone === 'string' ? normalizeHex(tone) : null;
		return hex ?? fail(`tom inválido: ${String(tone)}.`);
	});
}

function parseTarget(target: unknown, fail: Fail): string {
	const hex = typeof target === 'string' ? normalizeHex(target) : null;
	return hex ?? fail(`target inválido: ${String(target)}.`);
}

function parseVariants(variants: unknown, fail: Fail): SourceVariant[] {
	if (!Array.isArray(variants) || variants.length === 0) return fail('variants tem que ser uma lista com cores.');
	const seenIds = new Set<string>();
	const seenTones = new Set<string>();
	return (variants as unknown[]).map((entry) => {
		if (!isRecord(entry)) return fail('variants tem item que não é um objeto.');
		const { id, target } = entry;
		if (typeof id !== 'string' || !KEBAB_CASE.test(id)) return fail('id de variante tem que ser kebab-case.');
		const failVariant: Fail = (problem) => fail(`variante ${id}: ${problem}`);
		if (seenIds.has(id)) failVariant('id duplicado.');
		seenIds.add(id);
		const tones = parseTones(entry.tones, failVariant);
		if (tones.length === 0) failVariant('sem tones.');
		for (const tone of tones) {
			if (seenTones.has(tone)) failVariant(`tom ${tone} já usado em outra variante.`);
			seenTones.add(tone);
		}
		return { id, tones, ...(target !== undefined && { target: parseTarget(target, failVariant) }) };
	});
}

/** Valida `fontes.json` e devolve as fontes com os hex normalizados. Lança no primeiro problema. */
export function validateSources(data: unknown): Source[] {
	if (!Array.isArray(data)) throw new Error('fontes.json: a raiz tem que ser uma lista.');
	const seen = new Set<string>();
	return data.map((entry, index): Source => {
		if (!isRecord(entry)) throw new Error(`fontes.json: item ${index}: não é um objeto.`);
		const id = typeof entry.id === 'string' ? entry.id : `#${index}`;
		const fail: Fail = (problem) => {
			throw new Error(`fontes.json: ${id}: ${problem}`);
		};

		if (!KEBAB_CASE.test(id)) fail('id tem que ser kebab-case.');
		if (seen.has(id)) fail('id duplicado.');
		seen.add(id);

		const { name, file, url, tones, target, variants, excluded } = entry;
		if (typeof name !== 'string' || name.trim() === '') fail('name vazio.');
		if ((file === undefined) === (url === undefined)) fail('tem que ter file ou url, um só.');
		if (file !== undefined && (typeof file !== 'string' || !COMMONS_SVG.test(file))) {
			fail('file tem que ser "File:<nome>.svg".');
		}
		if (url !== undefined && (typeof url !== 'string' || !HTTPS_SVG.test(url))) {
			fail('url tem que ser "https://….svg".');
		}
		const origin = file === undefined ? { url: url as string } : { file: file as string };
		if (variants !== undefined) {
			if (tones !== undefined || target !== undefined || excluded !== undefined) {
				fail('variants não pode vir com tones, target nem excluded.');
			}
			return {
				id,
				name: name as string,
				...origin,
				tones: [],
				variants: parseVariants(variants, fail)
			};
		}
		const normalizedTones = parseTones(tones, fail);

		const source: Source = {
			id,
			name: name as string,
			...origin,
			tones: normalizedTones
		};
		if (target !== undefined) source.target = parseTarget(target, fail);
		if (excluded !== undefined) {
			if (typeof excluded !== 'string' || excluded.trim() === '') fail('excluded sem motivo.');
			if (normalizedTones.length > 0 || target !== undefined) {
				fail('excluded não pode ter tones nem target.');
			}
			source.excluded = excluded as string;
		}
		return source;
	});
}
