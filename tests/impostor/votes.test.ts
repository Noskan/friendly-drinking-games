import assert from 'node:assert/strict';
import { test } from 'node:test';
import { summarizeVotes } from '#lib/games/impostor/votes.ts';

const players = (ids: string[], extra: Record<string, { out?: boolean; left?: boolean }> = {}) =>
	ids.map((id) => ({ id, name: id.toUpperCase(), left: false, out: false, ...extra[id] }));

test('summarizeVotes: mais votado primeiro, empate na ordem de entrada, impostor sempre aparece', () => {
	const { cards, missing } = summarizeVotes(
		players(['a', 'b', 'c', 'd', 'e']),
		{ a: 'b', b: 'c', c: 'b', d: 'c' },
		'e'
	);
	assert.deepEqual(
		cards.map((c) => [c.id, c.voters]),
		[
			['b', ['A', 'C']],
			['c', ['B', 'D']],
			['e', []]
		]
	);
	assert.deepEqual(
		cards.map((c) => c.impostor),
		[false, false, true]
	);
	assert.deepEqual(missing, ['E']);
});

test('summarizeVotes: impostor votado não aparece duas vezes', () => {
	const { cards } = summarizeVotes(players(['a', 'b', 'c']), { a: 'b', b: 'a', c: 'b' }, 'b');
	assert.deepEqual(
		cards.map((c) => [c.id, c.impostor, c.voters.length]),
		[
			['b', true, 2],
			['a', false, 1]
		]
	);
});

test('summarizeVotes: quem está de fora não entra em "não votou"; quem saiu vem marcado', () => {
	const { cards, missing } = summarizeVotes(
		players(['a', 'b', 'c', 'd'], { d: { out: true }, c: { left: true } }),
		{ a: 'c', b: 'c' },
		'a'
	);
	assert.deepEqual(missing, []);
	const c = cards.find((card) => card.id === 'c');
	assert.equal(c?.left, true);
	assert.deepEqual(c?.voters, ['A', 'B']);
});
