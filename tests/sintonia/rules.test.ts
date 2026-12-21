import assert from 'node:assert/strict';
import { test } from 'node:test';
import rawData from '#lib/games/sintonia/data.json' with { type: 'json' };
import {
	BAND_2,
	BAND_3,
	BAND_4,
	MAX_CLUE_LENGTH,
	MAX_TARGET,
	MIN_TARGET,
	bandRange,
	buildRoundResult,
	clampGuess,
	cleanClue,
	drawSpectrum,
	guidePointsFor,
	layoutPins,
	pointsForGuess,
	randomTarget,
	scoreEntries,
	validateSintoniaData,
	verdictLabel
} from '#lib/games/sintonia/rules.ts';
import type { SintoniaSpectrum } from '#lib/games/sintonia/types.ts';
import { createSeededRng } from '#lib/utils/seeded.ts';

test('data.json do Sintonia passa pela validação sem erros', () => {
	const data = validateSintoniaData(rawData);
	assert.ok(data.categories.length >= 6);
	assert.ok(data.spectra.length >= 90);
});

test('pointsForGuess respeita os limites das faixas 4 / 3 / 2 / 0', () => {
	assert.equal(pointsForGuess(50, 50), 4);
	assert.equal(pointsForGuess(50 + BAND_4, 50), 4);
	assert.equal(pointsForGuess(50 - BAND_4, 50), 4);

	assert.equal(pointsForGuess(50 + BAND_4 + 1, 50), 3);
	assert.equal(pointsForGuess(50 + BAND_3, 50), 3);
	assert.equal(pointsForGuess(50 - BAND_3, 50), 3);

	assert.equal(pointsForGuess(50 + BAND_3 + 1, 50), 2);
	assert.equal(pointsForGuess(50 + BAND_2, 50), 2);
	assert.equal(pointsForGuess(50 - BAND_2, 50), 2);

	assert.equal(pointsForGuess(50 + BAND_2 + 1, 50), 0);
	assert.equal(pointsForGuess(0, 50), 0);
	assert.equal(pointsForGuess(100, 50), 0);
});

test('bandRange prende as faixas entre 0 e 100 perto das pontas', () => {
	assert.deepEqual(bandRange(50, BAND_4), { start: 46, end: 54 });
	assert.deepEqual(bandRange(4, BAND_4), { start: 0, end: 8 });
	assert.deepEqual(bandRange(4, BAND_2), { start: 0, end: 20 });
	assert.deepEqual(bandRange(96, BAND_2), { start: 80, end: 100 });
});

test('clampGuess arredonda e limita entre 0 e 100', () => {
	assert.equal(clampGuess(-5), 0);
	assert.equal(clampGuess(105), 100);
	assert.equal(clampGuess(42.6), 43);
	assert.equal(clampGuess(42.4), 42);
});

test('cleanClue junta espaços, apara as pontas e corta no limite', () => {
	assert.equal(cleanClue('  Jack   Sparrow \n'), 'Jack Sparrow');
	assert.equal(cleanClue('   '), '');
	assert.equal(cleanClue('x'.repeat(MAX_CLUE_LENGTH + 10)).length, MAX_CLUE_LENGTH);
	// Corte que cai num espaço não deixa espaço sobrando no fim.
	assert.equal(cleanClue(`${'a'.repeat(MAX_CLUE_LENGTH - 1)} bcd`), 'a'.repeat(MAX_CLUE_LENGTH - 1));
});

test('randomTarget fica sempre dentro de [MIN_TARGET, MAX_TARGET]', () => {
	const rng = createSeededRng(42);
	for (let i = 0; i < 300; i++) {
		const t = randomTarget(rng);
		assert.ok(Number.isInteger(t) && t >= MIN_TARGET && t <= MAX_TARGET, `alvo fora: ${t}`);
	}
});

test('guidePointsFor calcula a média arredondada dos chutes enviados e zera se a guia saiu', () => {
	const entries = [
		{ id: 'b', name: 'B', guess: 50, distance: 0, points: 4 as const },
		{ id: 'c', name: 'C', guess: 58, distance: 8, points: 3 as const },
		{ id: 'd', name: 'D', guess: null, distance: null, points: 0 as const }
	];
	// Média só de quem chutou: (4 + 3) / 2 = 3.5 -> 4
	assert.equal(guidePointsFor(entries, false), 4);
	// Guia saiu -> 0
	assert.equal(guidePointsFor(entries, true), 0);
	// Ninguém chutou -> 0
	assert.equal(guidePointsFor([entries[2]!], false), 0);
});

test('buildRoundResult ordena do mais perto ao mais longe e põe quem não chutou por último', () => {
	const result = buildRoundResult(
		{ id: 'a', name: 'Ana', left: false },
		[
			{ id: 'b', name: 'Beto' },
			{ id: 'c', name: 'Caio' },
			{ id: 'd', name: 'Dani' }
		],
		{ b: 80, c: 52 },
		50
	);
	assert.deepEqual(
		result.entries.map((e) => [e.id, e.points, e.distance]),
		[
			['c', 4, 2],
			['b', 0, 30],
			['d', 0, null]
		]
	);
	// Média de quem chutou: (4 + 0) / 2 = 2
	assert.equal(result.guidePoints, 2);
	assert.equal(result.guideLeft, false);
});

test('drawSpectrum não repete usados, evita repetir categoria seguida e recomeça quando acaba', () => {
	const spectra: SintoniaSpectrum[] = [
		{ id: 's1', category: 'a', left: 'L1', right: 'R1' },
		{ id: 's2', category: 'a', left: 'L2', right: 'R2' },
		{ id: 's3', category: 'b', left: 'L3', right: 'R3' }
	];
	const rng = createSeededRng(1);

	const first = drawSpectrum(spectra, [], 'a', rng);
	assert.equal(first.spectrum.id, 's3');
	assert.equal(first.restarted, false);
	assert.deepEqual(first.used, ['s3']);

	const second = drawSpectrum(spectra, first.used, first.lastCategory, rng);
	assert.equal(second.spectrum.category, 'a');
	assert.equal(second.restarted, false);

	const third = drawSpectrum(spectra, second.used, second.lastCategory, rng);
	assert.equal(third.used.length, 3);
	assert.equal(third.restarted, false);

	const fourth = drawSpectrum(spectra, third.used, third.lastCategory, rng);
	assert.equal(fourth.restarted, true);
	assert.equal(fourth.used.length, 1);
});

test('layoutPins separa pinos próximos em níveis diferentes e ignora quem não chutou', () => {
	const result = layoutPins([
		{ id: 'a', name: 'A', guess: 50, distance: 0, points: 4 },
		{ id: 'b', name: 'B', guess: 52, distance: 2, points: 4 },
		{ id: 'c', name: 'C', guess: 54, distance: 4, points: 4 },
		{ id: 'd', name: 'D', guess: 90, distance: 40, points: 0 },
		{ id: 'e', name: 'E', guess: null, distance: null, points: 0 }
	]);
	assert.equal(result.pins.length, 4);
	assert.equal(result.tiers, 3);
	const byId = new Map(result.pins.map((p) => [p.id, p]));
	assert.equal(byId.get('a')?.tier, 0);
	assert.equal(byId.get('b')?.tier, 1);
	assert.equal(byId.get('c')?.tier, 2);
	// Longe o bastante do 50 -> reaproveita o nível 0!
	assert.equal(byId.get('d')?.tier, 0);
	// Ordem (rank) segue a lista original (mais perto = 1)
	assert.equal(byId.get('a')?.rank, 1);
	assert.equal(byId.get('d')?.rank, 4);
});

test('verdictLabel e scoreEntries', () => {
	assert.equal(verdictLabel(4, 50), 'Na mosca!');
	assert.equal(verdictLabel(3, 58), 'Quase lá!');
	assert.equal(verdictLabel(2, 64), 'Raspando!');
	assert.equal(verdictLabel(0, 90), 'Passou longe');
	assert.equal(verdictLabel(0, null), 'Não chutou');

	assert.deepEqual(
		scoreEntries([
			{ id: 'a', name: 'Ana', score: 9, left: false },
			{ id: 'b', name: 'Beto', score: 4, left: true }
		]),
		[
			{ name: 'Ana', score: 9 },
			{ name: 'Beto', score: 4 }
		]
	);
});
