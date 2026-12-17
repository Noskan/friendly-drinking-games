import type { OriginalMeta } from './fontes.ts';

/** Header de toda requisição: genérico, sem nada do usuário nem do projeto. */
export const USER_AGENT = 'escudos-script/1.0';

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
