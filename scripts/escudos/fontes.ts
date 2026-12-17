import { normalizeHex } from './cores.ts';

/** Uma entrada de `fontes.json`: qual arquivo do Commons é o escudo do clube e qual cor vira alvo. */
export interface Source {
	/** kebab-case; vira o nome do SVG e o prefixo dos ids. */
	id: string;
	name: string;
	/** Título exato no Commons, com o prefixo "File:". */
	file: string;
	/** Hex do SVG normalizado que viram `currentColor`. Vazio até a curadoria. */
	tones: string[];
	/** Gabarito, quando não for `tones[0]`. */
	target?: string;
	/** Motivo para o clube ficar fora do modo (ex.: só preto e branco). */
	excluded?: string;
}

/** O que o Commons diz do arquivo baixado. */
export interface OriginalMeta {
	file: string;
	/** URL do SVG em upload.wikimedia.org. */
	url: string;
	/** Página do arquivo no Commons (licença e autoria). */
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

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Valida `fontes.json` e devolve as fontes com os hex normalizados. Lança no primeiro problema. */
export function validateSources(data: unknown): Source[] {
	if (!Array.isArray(data)) throw new Error('fontes.json: a raiz tem que ser uma lista.');
	const seen = new Set<string>();
	return data.map((entry, index): Source => {
		if (!isRecord(entry)) throw new Error(`fontes.json: item ${index}: não é um objeto.`);
		const id = typeof entry.id === 'string' ? entry.id : `#${index}`;
		const fail = (problem: string): never => {
			throw new Error(`fontes.json: ${id}: ${problem}`);
		};

		if (!KEBAB_CASE.test(id)) fail('id tem que ser kebab-case.');
		if (seen.has(id)) fail('id duplicado.');
		seen.add(id);

		const { name, file, tones, target, excluded } = entry;
		if (typeof name !== 'string' || name.trim() === '') fail('name vazio.');
		if (typeof file !== 'string' || !COMMONS_SVG.test(file)) {
			fail('file tem que ser "File:<nome>.svg".');
		}
		if (!Array.isArray(tones)) fail('tones tem que ser uma lista.');
		const normalizedTones = (tones as unknown[]).map((tone) => {
			const hex = typeof tone === 'string' ? normalizeHex(tone) : null;
			return hex ?? fail(`tom inválido: ${String(tone)}.`);
		});

		const source: Source = {
			id,
			name: name as string,
			file: file as string,
			tones: normalizedTones
		};
		if (target !== undefined) {
			const hex = typeof target === 'string' ? normalizeHex(target) : null;
			source.target = hex ?? fail(`target inválido: ${String(target)}.`);
		}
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
