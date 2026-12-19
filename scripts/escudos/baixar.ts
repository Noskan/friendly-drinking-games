// Baixa do Commons o SVG original de cada fonte de fontes.json e guarda licença e autoria.
// Uso: npm run escudos:baixar, marcas:baixar ou bandeiras:baixar
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { getCollection } from './colecoes.ts';
import { imageInfoUrl, parseImageInfo, politeFetch } from './commons.ts';
import { validateSources, type OriginalsMeta } from './fontes.ts';

const { dataDir } = getCollection(process.argv[2]);
const originalsDir = new URL('originais/', dataDir);
const metaPath = new URL('meta.json', originalsDir);

/** Pausa entre arquivos, para não esbarrar no limite de requisições da Wikimedia. */
const PAUSE_MS = 1500;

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
	if (existsSync(svgPath) && meta[source.id]?.file === source.file) {
		kept++;
		continue;
	}
	if (downloaded + errors.length > 0) await new Promise((resolve) => setTimeout(resolve, PAUSE_MS));
	try {
		const info = parseImageInfo(
			await (await politeFetch(imageInfoUrl(source.file))).json(),
			source.file
		);
		const bytes = Buffer.from(await (await politeFetch(info.url)).arrayBuffer());
		const sha1 = createHash('sha1').update(bytes).digest('hex');
		if (sha1 !== info.sha1) throw new Error(`sha1 não bate (${sha1} ≠ ${info.sha1})`);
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
