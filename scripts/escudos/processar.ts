// Gera os escudos do jogo a partir dos originais e da curadoria em fontes.json, mais a folha de
// conferência (scripts/escudos/conferencia.html).
// Uso: npm run escudos:processar
import { existsSync } from 'node:fs';
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { validateEscudos, type Escudo } from '../../src/lib/games/paleta/escudos/validar.ts';
import { forgottenTones, missingTones } from './cores.ts';
import { buildSheet, type SheetItem } from './folha.ts';
import { validateSources, type OriginalsMeta } from './fontes.ts';
import { applyTarget, leftoverTones, listColors, normalizeSvg, rejectionReason } from './svg.ts';

const here = new URL('./', import.meta.url);
const originalsDir = new URL('originais/', here);
const outDir = new URL('../../src/lib/games/paleta/escudos/', here);

const sources = validateSources(JSON.parse(await readFile(new URL('fontes.json', here), 'utf8')));
const metaPath = new URL('meta.json', originalsDir);
const meta: OriginalsMeta = existsSync(metaPath)
	? (JSON.parse(await readFile(metaPath, 'utf8')) as OriginalsMeta)
	: {};

// Começa do zero: escudo que saiu da curadoria não pode deixar SVG velho para trás.
await mkdir(outDir, { recursive: true });
for (const name of await readdir(outDir)) {
	if (name.endsWith('.svg')) await rm(new URL(name, outDir));
}

const items: SheetItem[] = [];
const escudos: Escudo[] = [];

for (const source of sources) {
	const base = { id: source.id, name: source.name, colors: [] as string[], tones: source.tones };
	if (source.excluded) {
		items.push({ ...base, status: 'fora', message: source.excluded });
		continue;
	}
	const originalPath = new URL(`${source.id}.svg`, originalsDir);
	const info = meta[source.id];
	if (!existsSync(originalPath) || !info) {
		items.push({ ...base, status: 'erro', message: 'sem original: rode npm run escudos:baixar' });
		continue;
	}

	const original = normalizeSvg(await readFile(originalPath, 'utf8'), source.id);
	const colors = listColors(original);
	const item: SheetItem = { ...base, status: 'pendente', original, colors };
	items.push(item);

	const reason = rejectionReason(original);
	if (reason) {
		Object.assign(item, { status: 'recusado', message: reason });
		continue;
	}
	if (source.tones.length === 0) {
		item.message = 'escolher a cor-alvo (tones)';
		continue;
	}
	const missing = missingTones(colors, source.tones);
	if (missing.length > 0) {
		Object.assign(item, { status: 'erro', message: `tom que não existe no SVG: ${missing.join(', ')}` });
		continue;
	}
	const forgotten = forgottenTones(colors, source.tones);
	if (forgotten.length > 0) {
		Object.assign(item, { status: 'erro', message: `tom parecido ficou de fora: ${forgotten.join(', ')}` });
		continue;
	}
	try {
		const painted = applyTarget(original, source.tones);
		const leftover = leftoverTones(painted, source.tones);
		if (leftover.length > 0) throw new Error(`a cor-alvo sobrou fora de fill/stroke: ${leftover.join(', ')}`);
		await writeFile(new URL(`${source.id}.svg`, outDir), `${painted}\n`);
		Object.assign(item, { status: 'pronto', painted });
		escudos.push({
			id: source.id,
			name: source.name,
			target: source.target ?? (source.tones[0] as string),
			source: { file: info.file, url: info.pageUrl, license: info.license, author: info.author }
		});
	} catch (error) {
		Object.assign(item, {
			status: 'erro',
			message: error instanceof Error ? error.message : String(error)
		});
	}
}

if (escudos.length > 0) {
	validateEscudos(
		escudos,
		escudos.map((escudo) => escudo.id)
	);
}
await writeFile(new URL('escudos.json', outDir), `${JSON.stringify(escudos, null, '\t')}\n`);
await writeFile(new URL('conferencia.html', here), buildSheet(items));

const count = (status: SheetItem['status']): number =>
	items.filter((item) => item.status === status).length;
for (const item of items) {
	if (item.status === 'recusado' || item.status === 'erro') {
		console.error(`${item.status}: ${item.id}: ${item.message ?? ''}`);
	}
}
console.log(
	`prontos: ${count('pronto')} · pendentes: ${count('pendente')} · fora: ${count('fora')} · ` +
		`recusados: ${count('recusado')} · erros: ${count('erro')}`
);
if (count('recusado') + count('erro') > 0) process.exitCode = 1;
