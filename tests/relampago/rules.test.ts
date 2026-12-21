import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
	cleanValue,
	drawProva,
	formatResult,
	PROVA_KINDS,
	provaLosers,
	scoreEntries,
	sortEntries
} from '#lib/games/relampago/rules.ts';
import type { ProvaKind } from '#lib/games/relampago/types.ts';
import { createSeededRng } from '#lib/utils/seeded.ts';

const done = (id: string, value: number | null) => ({ id, sent: true, value });
const missing = (id: string) => ({ id, sent: false, value: null });

test('cleanValue: sinal verde', () => {
	assert.equal(cleanValue('sinal', 250), 250);
	assert.equal(cleanValue('sinal', 250.6), 251);
	assert.equal(cleanValue('sinal', 99), null, 'rápido demais: queimou');
	assert.equal(cleanValue('sinal', 0), null);
	assert.equal(cleanValue('sinal', null), null, 'clicou antes do verde');
	assert.equal(cleanValue('sinal', 2001), undefined);
	assert.equal(cleanValue('sinal', -5), undefined);
});

test('cleanValue: cronômetro cego e metralhadora', () => {
	assert.equal(cleanValue('cego', 9870), 9870);
	assert.equal(cleanValue('cego', null), undefined);
	assert.equal(cleanValue('cego', 20001), undefined);
	assert.equal(cleanValue('metralhadora', 37), 37);
	assert.equal(cleanValue('metralhadora', 0), 0);
	assert.equal(cleanValue('metralhadora', 201), undefined);
	assert.equal(cleanValue('metralhadora', 3.5), undefined);
	assert.equal(cleanValue('metralhadora', null), undefined);
});

test('provaLosers: o pior perde; empate no pior, perdem todos', () => {
	assert.deepEqual(provaLosers('sinal', [done('a', 231), done('b', 284), done('c', 410)]), ['c']);
	assert.deepEqual(provaLosers('sinal', [done('a', 231), done('b', 410), done('c', 410)]), ['b', 'c']);
});

test('provaLosers: queimou e não fez são piores que qualquer tempo', () => {
	assert.deepEqual(provaLosers('sinal', [done('a', 1900), done('b', null), missing('c')]), ['b', 'c']);
	assert.deepEqual(provaLosers('metralhadora', [done('a', 0), missing('b')]), ['b']);
});

test('provaLosers: todos empatados no pior, ninguém perde', () => {
	assert.deepEqual(provaLosers('sinal', [done('a', null), done('b', null)]), []);
	assert.deepEqual(provaLosers('cego', [done('a', 9800), done('b', 10200)]), []);
	assert.deepEqual(provaLosers('sinal', []), []);
});

test('provaLosers: cego pela distância de 10s, metralhadora maior é melhor', () => {
	assert.deepEqual(provaLosers('cego', [done('a', 9870), done('b', 10500), done('c', 9600)]), ['b']);
	assert.deepEqual(provaLosers('metralhadora', [done('a', 37), done('b', 22), done('c', 41)]), ['b']);
});

test('sortEntries: do melhor pro pior, quem não fez no fim', () => {
	const sorted = sortEntries('cego', [missing('d'), done('a', 10500), done('b', 9990), done('c', 9000)]);
	assert.deepEqual(
		sorted.map((e) => e.id),
		['b', 'a', 'c', 'd']
	);
});

test('drawProva: passa pelas três antes de repetir e não repete na virada', () => {
	const rng = createSeededRng(3);
	let bag: ProvaKind[] = [];
	let last: ProvaKind | null = null;
	const seen: ProvaKind[] = [];
	for (let i = 0; i < 30; i++) {
		const drawn = drawProva(bag, last, rng);
		if (last !== null) assert.notEqual(drawn.kind, last);
		seen.push(drawn.kind);
		({ bag } = drawn);
		last = drawn.kind;
	}
	for (let i = 0; i < 30; i += 3) assert.deepEqual([...seen.slice(i, i + 3)].sort(), [...PROVA_KINDS].sort());
});

test('formatResult: textos de cada prova', () => {
	assert.equal(formatResult('sinal', done('a', 231)), '0,231s');
	assert.equal(formatResult('sinal', done('a', null)), 'queimou');
	assert.equal(formatResult('sinal', missing('a')), 'não clicou');
	assert.equal(formatResult('cego', done('a', 9870)), '9,87s');
	assert.equal(formatResult('cego', missing('a')), 'não parou');
	assert.equal(formatResult('metralhadora', done('a', 37)), '37 cliques');
	assert.equal(formatResult('metralhadora', done('a', 1)), '1 clique');
	assert.equal(formatResult('metralhadora', missing('a')), 'não clicou');
});

test('scoreEntries: vivos na frente pelos copinhos, depois quem saiu mais tarde', () => {
	const player = (name: string, lives: number, eliminatedRound: number | null) => ({
		id: name,
		name,
		lives,
		eliminatedRound,
		left: false
	});
	assert.deepEqual(scoreEntries([player('a', 2, null), player('b', 0, 4), player('c', 0, 7)]), [
		{ name: 'a', score: 1002 },
		{ name: 'b', score: 4 },
		{ name: 'c', score: 7 }
	]);
});
