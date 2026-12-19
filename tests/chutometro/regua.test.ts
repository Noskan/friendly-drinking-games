import assert from 'node:assert/strict';
import { test } from 'node:test';
import { reguaLayout, type ReguaMark } from '#lib/games/chutometro/regua.ts';
import { buildRoundResult } from '#lib/games/chutometro/rules.ts';

/** Rodada em que cada chute é de uma pessoa: p0, p1… (null: não chutou). */
function round(answer: number, guesses: (number | null)[]) {
	const players = guesses.map((_, i) => ({ id: `p${i}`, name: `p${i}`, lives: 3, eliminatedRound: null, left: false }));
	const sent = Object.fromEntries(guesses.flatMap((g, i) => (g === null ? [] : [[`p${i}`, g]])));
	return buildRoundResult(players, sent, answer);
}

function assertFits(height: number, marks: ReguaMark[], heights: Record<string, number> = {}) {
	for (const side of ['left', 'right']) {
		let previous = 0;
		for (const mark of marks.filter((m) => m.side === side)) {
			const half = (heights[mark.key] ?? 46) / 2;
			assert.ok(mark.labelY - half >= previous - 1e-9, `${mark.key} por cima do anterior ou do topo`);
			previous = mark.labelY + half;
		}
		assert.ok(previous <= height + 1e-9, 'rótulo passa do fim');
	}
}

test('lados alternam e a resposta fica à direita', () => {
	for (const guesses of [[1], [1, 200], [101, 102, 103], [1, 2, 3, 150], [99, 98, 97, 96, 95, 101]]) {
		const { marks } = reguaLayout(round(100, guesses));
		assert.equal(marks.find((m) => m.kind === 'answer')?.side, 'right');
		marks.slice(1).forEach((mark, i) => assert.notEqual(mark.side, marks[i]?.side));
	}
});

test('maior em cima, e o marcador segue o valor', () => {
	const { height, marks } = reguaLayout(round(100, [50, 150]));
	assert.deepEqual(marks.map((m) => m.value), ['150', '100', '50']);
	assert.deepEqual(marks.map((m) => m.y), [28, height / 2, height - 28]);
});

test('chutes iguais viram um marcador só; quem cravou divide a altura com a resposta', () => {
	const { marks } = reguaLayout(round(100, [100, 100, 80, 80, 10]));
	assert.deepEqual(marks.map((m) => [m.names, m.kind]), [
		['Resposta', 'answer'],
		['p0 e p1', 'guess'],
		['p2 e p3', 'guess'],
		['p4', 'loser']
	]);
	assert.equal(marks[0]?.y, marks[1]?.y);
});

test('quem não chutou não entra na régua', () => {
	const { marks } = reguaLayout(round(100, [90, null]));
	assert.deepEqual(marks.map((m) => m.names), ['Resposta', 'p0']);
});

test('rótulos não se sobrepõem nem com todos colados num canto', () => {
	const near = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
	for (const far of [1000, -1000]) {
		const { height, marks } = reguaLayout(round(0, [...near, far]));
		assertFits(height, marks);
	}
});

test('rótulos altos (muitos nomes) aumentam a régua e continuam sem sobreposição', () => {
	const result = round(100, [101, 102, 103, 104, 105, 99, 500]);
	const heights = { '10100': 240, '10200': 84, '10300': 180, answer: 46, '50000': 120 };
	const { height, marks } = reguaLayout(result, heights);
	assertFits(height, marks, heights);
	assert.ok(height > reguaLayout(result).height);
});

test('todos cravaram: tudo no meio, sem NaN', () => {
	const { height, marks } = reguaLayout(round(100, [100, 100]));
	assert.deepEqual(marks.map((m) => m.y), [height / 2, height / 2]);
	assertFits(height, marks);
});
