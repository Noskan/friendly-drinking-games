// Fontes baixadas por endereço (`url` em fontes.json), fora do Commons: o arquivo não traz licença nem autoria,
// que vêm da coleção.
import { createHash } from 'node:crypto';
import type { OriginalMeta } from './fontes.ts';

/** Licença e autoria dos SVGs que uma coleção baixa por `url`. */
export interface UrlCredit {
	license: string;
	author: string;
}

export function sha1Hex(bytes: Uint8Array): string {
	return createHash('sha1').update(bytes).digest('hex');
}

const GITHUB_RAW = /^https:\/\/raw\.githubusercontent\.com\/([^/]+)\/([^/]+)\/([^/]+)\/(.+)$/;

/** Página para ver o arquivo: no GitHub, a do repositório em vez do arquivo cru; senão, o próprio endereço. */
export function pageUrlOf(url: string): string {
	const match = GITHUB_RAW.exec(url);
	if (!match) return url;
	const [, owner, repo, ref, path] = match;
	return `https://github.com/${owner}/${repo}/blob/${ref}/${path}`;
}

/** O que `meta.json` guarda de um SVG baixado por `url`. */
export function urlMeta(url: string, bytes: Uint8Array, credit: UrlCredit, now: Date): OriginalMeta {
	return {
		file: url,
		url,
		pageUrl: pageUrlOf(url),
		sha1: sha1Hex(bytes),
		timestamp: now.toISOString(),
		license: credit.license,
		author: credit.author
	};
}
