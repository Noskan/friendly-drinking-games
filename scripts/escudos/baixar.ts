// Baixa o SVG original de cada fonte de fontes.json (do Commons, ou do endereço em `url`) e guarda licença e
// autoria.
// Uso: npm run escudos:baixar, marcas:baixar, bandeiras:baixar ou pokemon:baixar
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { getCollection } from './colecoes.ts';
import { imageInfoUrl, parseImageInfo, politeFetch } from './commons.ts';
import { sha1Hex, urlMeta } from './endereco.ts';
import { sourceOrigin, validateSources, type OriginalMeta, type OriginalsMeta, type Source } from './fontes.ts';

const { dataDir, credit } = getCollection(process.argv[2]);
const originalsDir = new URL('originais/', dataDir);
const metaPath = new URL('meta.json', originalsDir);

/** Pausa entre arquivos, para não esbarrar no limite de requisições da Wikimedia. */
const PAUSE_MS = 1500;

/** Baixa do Commons e confere o sha1 que ele informa. */
async function fromCommons(file: string): Promise<{ bytes: Buffer; info: OriginalMeta }> {
	const info = parseImageInfo(await (await politeFetch(imageInfoUrl(file))).json(), file);
	const bytes = Buffer.from(await (await politeFetch(info.url)).arrayBuffer());
	const sha1 = sha1Hex(bytes);
	if (sha1 !== info.sha1) throw new Error(`sha1 não bate (${sha1} ≠ ${info.sha1})`);
	return { bytes, info };
}

/** Baixa do endereço; licença e autoria vêm da coleção. */
async function fromUrl(url: string): Promise<{ bytes: Buffer; info: OriginalMeta }> {
	if (!credit) throw new Error('fonte com url numa coleção sem credit (colecoes.ts)');
	const bytes = Buffer.from(await (await politeFetch(url)).arrayBuffer());
	return { bytes, info: urlMeta(url, bytes, credit, new Date()) };
}

function download(source: Source): Promise<{ bytes: Buffer; info: OriginalMeta }> {
	return source.file ? fromCommons(source.file) : fromUrl(sourceOrigin(source));
}

const sources = validateSources(JSON.parse(await readFile(new URL('fontes.json', dataDir), 'utf8')));
const meta: OriginalsMeta = existsSync(metaPath)
	? (JSON.parse(await readFile(metaPath, 'utf8')) as OriginalsMeta)
	: {};
await mkdir(originalsDir, { recursive: true });

let downloaded = 0;
let kept = 0;
const errors: string[] = [];

for (const source of sources) {
	if (source.excluded) continue;
	const svgPath = new URL(`${source.id}.svg`, originalsDir);
	if (existsSync(svgPath) && meta[source.id]?.file === sourceOrigin(source)) {
		kept++;
		continue;
	}
	if (downloaded + errors.length > 0) await new Promise((resolve) => setTimeout(resolve, PAUSE_MS));
	try {
		const { bytes, info } = await download(source);
		await writeFile(svgPath, bytes);
		meta[source.id] = info;
		downloaded++;
		console.log(`baixado: ${source.id} (${info.license})`);
	} catch (error) {
		errors.push(`${source.id}: ${error instanceof Error ? error.message : String(error)}`);
	}
}

const sorted = Object.fromEntries(Object.entries(meta).sort(([a], [b]) => a.localeCompare(b)));
await writeFile(metaPath, `${JSON.stringify(sorted, null, '\t')}\n`);

for (const error of errors) console.error(`erro: ${error}`);
console.log(`baixados: ${downloaded} · já tinha: ${kept} · erros: ${errors.length}`);
if (errors.length > 0) process.exitCode = 1;
