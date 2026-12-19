import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { viewBoxRatio } from '#lib/games/paleta/viewBox.ts';

test('proporção do viewBox, com espaço ou vírgula', () => {
	assert.equal(viewBoxRatio('<svg viewBox="0 0 1400 550"><path/></svg>'), 1400 / 550);
	assert.equal(viewBoxRatio('<svg xmlns="x" viewBox="-5 -5 945 630"/>'), 1.5);
	assert.equal(viewBoxRatio('<svg viewBox="0,0 5,3"/>'), 5 / 3);
});

test('sem viewBox ou com tamanho inválido: null', () => {
	assert.equal(viewBoxRatio('<svg width="10"><path/></svg>'), null);
	assert.equal(viewBoxRatio('<svg viewBox="0 0 10 0"/>'), null);
	assert.equal(viewBoxRatio('<svg viewBox="0 0 10"/>'), null);
	assert.equal(viewBoxRatio('<svg viewBox="a b c d"/>'), null);
});

test('toda bandeira tem proporção conhecida; a do Catar é comprida e a da Suíça, quadrada', async () => {
	const dir = new URL('../../src/lib/games/paleta/bandeiras/', import.meta.url);
	const files = (await readdir(dir)).filter((name) => name.endsWith('.svg'));
	assert.ok(files.length > 0);
	const ratios = new Map<string, number | null>();
	for (const file of files) ratios.set(file, viewBoxRatio(await readFile(new URL(file, dir), 'utf8')));
	for (const [file, ratio] of ratios) assert.ok(ratio && ratio >= 1 && ratio < 3, `${file}: ${ratio}`);
	assert.equal(ratios.get('suica-vermelho.svg'), 1);
	assert.equal(ratios.get('catar-vinho.svg'), 1400 / 550);
});
