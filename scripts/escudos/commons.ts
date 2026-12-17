import type { OriginalMeta } from './fontes.ts';

/** Header de toda requisição: genérico, sem nada do usuário nem do projeto. */
export const USER_AGENT = 'escudos-script/1.0';

export interface FetchDeps {
	fetch: (url: string, init: RequestInit) => Promise<Response>;
	sleep: (ms: number) => Promise<void>;
}

const defaultDeps: FetchDeps = {
	fetch: (url, init) => fetch(url, init),
	sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms))
};

const MAX_ATTEMPTS = 5;

/**
 * GET com o User-Agent do script que respeita o limite da Wikimedia: no 429 (ou 503) espera o
 * `Retry-After` (ou 5s, 10s, 20s...) e tenta de novo, até 5 vezes. Lança em qualquer outro erro.
 */
export async function politeFetch(url: string, deps: FetchDeps = defaultDeps): Promise<Response> {
	for (let attempt = 1; ; attempt++) {
		const response = await deps.fetch(url, { headers: { 'User-Agent': USER_AGENT } });
		if (response.ok) return response;
		const retryable = response.status === 429 || response.status === 503;
		if (!retryable || attempt >= MAX_ATTEMPTS) {
			throw new Error(`HTTP ${response.status} em ${url}`);
		}
		const retryAfter = Number(response.headers.get('Retry-After'));
		await deps.sleep(retryAfter > 0 ? retryAfter * 1000 : 5000 * 2 ** (attempt - 1));
	}
}

/** URL da API do Commons que devolve link, sha1, data e licença de um arquivo. */
export function imageInfoUrl(file: string): string {
	return (
		'https://commons.wikimedia.org/w/api.php?action=query&format=json&formatversion=2' +
		'&prop=imageinfo&iiprop=url|sha1|timestamp|extmetadata&titles=' +
		encodeURIComponent(file)
	);
}

const ENTITIES: Record<string, string> = {
	'&amp;': '&',
	'&lt;': '<',
	'&gt;': '>',
	'&quot;': '"',
	'&#39;': "'"
};

/** Texto puro de um trecho HTML do extmetadata (autor vem com links). */
export function stripHtml(html: string): string {
	return html
		.replace(/<[^>]*>/g, '')
		.replace(/&(amp|lt|gt|quot|#39);/g, (entity) => ENTITIES[entity] ?? entity)
		.replace(/\s+/g, ' ')
		.trim();
}

function get(value: unknown, ...path: (string | number)[]): unknown {
	let current = value;
	for (const key of path) {
		if (typeof current !== 'object' || current === null) return undefined;
		current = (current as Record<string | number, unknown>)[key];
	}
	return current;
}

function text(value: unknown): string | undefined {
	return typeof value === 'string' && value.trim() !== '' ? value : undefined;
}

/** Lê a resposta de `imageInfoUrl` (formatversion=2). Lança se o arquivo não existir ou não for SVG. */
export function parseImageInfo(response: unknown, file: string): OriginalMeta {
	const page = get(response, 'query', 'pages', 0);
	if (page === undefined || get(page, 'missing')) {
		throw new Error(`Commons: arquivo não encontrado: ${file}`);
	}
	const info = get(page, 'imageinfo', 0);
	// O Commons anexa ?utm_... ao link do arquivo; guarda o link limpo.
	const url = text(get(info, 'url'))?.split('?')[0];
	const pageUrl = text(get(info, 'descriptionurl'));
	const sha1 = text(get(info, 'sha1'));
	const timestamp = text(get(info, 'timestamp'));
	if (!url || !pageUrl || !sha1 || !timestamp) {
		throw new Error(`Commons: resposta sem imageinfo completo para ${file}`);
	}
	if (!url.toLowerCase().endsWith('.svg')) throw new Error(`Commons: ${file} não é SVG (${url})`);

	const license = text(get(info, 'extmetadata', 'LicenseShortName', 'value'));
	const artist = text(get(info, 'extmetadata', 'Artist', 'value'));
	return {
		file,
		url,
		pageUrl,
		sha1,
		timestamp,
		license: license ? stripHtml(license) : 'desconhecida',
		author: (artist && stripHtml(artist)) || 'desconhecido'
	};
}
