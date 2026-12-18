import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
	buildRoundResult,
	formatValue,
	parseGuess,
	roundLosers,
	rulerPercent,
	scoreEntries,
	STARTING_LIVES
} from '#lib/games/chutometro/rules.ts';
import type { ChutometroPlayer } from '#lib/games/chutometro/types.ts';

const p = (id: string, extra: Partial<ChutometroPlayer> = {}): ChutometroPlayer => ({
	id,
	name: id.toUpperCase(),
	lives: STARTING_LIVES,
	eliminatedRound: null,
	left: false,
	...extra
});

test('parseGuess: pt-BR', () => {
	const cases: [string, number | null][] = [
		['116', 116],
		[' 116 ', 116],
		['8.849', 8849],
		['1.234.567', 1234567],
		['13,29', 13.29],
		['12,5', 12.5],
		['-5', -5],
		['0', 0],
		['13.29', null],
		['1,234', null],
		['1.2.3', null],
		['', null],
		['abc', null],
		['1e5', null],
		['12,', null],
		['1 000', null],
		['9999999999999', null]
	];
	for (const [input, expected] of cases) assert.equal(parseGuess(input), expected, input);
});

test('roundLosers: exemplo do usuário', () => {
	const g = { a: 100, b: 120, c: 116, d: 116, e: 112 };
	assert.deepEqual(roundLosers(['a', 'b', 'c', 'd', 'e'], g, 116), ['a']);
});

test('roundLosers: empate no mais longe tira vida dos empatados', () => {
	assert.deepEqual(roundLosers(['a', 'b', 'c'], { a: 10, b: 30, c: 20 }, 20).sort(), ['a', 'b']);
});

test('roundLosers: todos empatados (inclui 1x1) → ninguém', () => {
	assert.deepEqual(roundLosers(['a', 'b'], { a: 10, b: 30 }, 20), []);
	assert.deepEqual(roundLosers(['a', 'b', 'c'], { a: 5, b: 5, c: 5 }, 9), []);
});

test('roundLosers: quem não mandou conta como mais longe; ninguém mandou → ninguém perde', () => {
	assert.deepEqual(roundLosers(['a', 'b', 'c'], { a: 1, b: 1000 }, 500), ['c']);
	assert.deepEqual(roundLosers(['a', 'b', 'c'], { a: 1 }, 500).sort(), ['b', 'c']);
	assert.deepEqual(roundLosers(['a', 'b'], {}, 500), []);
});

test('roundLosers: decimais comparados em centésimos', () => {
	assert.deepEqual(roundLosers(['a', 'b', 'c'], { a: 0.1 + 0.2, b: 0.3, c: 0 }, 0.3), ['c']);
});

test('buildRoundResult: ordem por distância, sem chute por último', () => {
	const r = buildRoundResult([p('a'), p('b'), p('c')], { a: 100, b: 118 }, 116);
	assert.equal(r.answer, 116);
	assert.deepEqual(r.losers, ['c']);
	assert.deepEqual(
		r.entries.map((e) => [e.id, e.name, e.guess, e.distance, e.lostLife]),
		[
			['b', 'B', 118, 2, false],
			['a', 'A', 100, 16, false],
			['c', 'C', null, null, true]
		]
	);
});

test('buildRoundResult: distância em decimal sem resto de ponto flutuante', () => {
	const r = buildRoundResult([p('a'), p('b')], { a: 0.1, b: 13.5 }, 13.29);
	assert.deepEqual(
		r.entries.map((e) => e.distance),
		[0.21, 13.19]
	);
});

test('rulerPercent: resposta fora dos chutes alarga a faixa; largura zero → 50', () => {
	const pct = rulerPercent([100, 120], 140);
	assert.equal(pct(100), 0);
	assert.equal(pct(140), 100);
	assert.equal(pct(120), 50);
	assert.equal(rulerPercent([7, 7], 7)(7), 50);
	assert.equal(rulerPercent([], 7)(7), 50);
});

test('formatValue', () => {
	assert.equal(formatValue(384400, 'km'), '384.400 km');
	assert.equal(formatValue(1888), '1888');
	assert.equal(formatValue(13.29, 'km'), '13,29 km');
});

test('scoreEntries: vivos por vidas na frente, depois por rodada de saída', () => {
	const players = [
		p('d', { lives: 0, eliminatedRound: 2 }),
		p('a', { lives: 2 }),
		p('c', { lives: 0, eliminatedRound: 5, left: true }),
		p('b', { lives: 1 })
	];
	assert.deepEqual(scoreEntries(players), [
		{ name: 'D', score: 2 },
		{ name: 'A', score: 1002 },
		{ name: 'C', score: 5 },
		{ name: 'B', score: 1001 }
	]);
});
