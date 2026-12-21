import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bestAndWorst } from '#lib/games/paleta/highlights.ts';

test('bestAndWorst: maior e menor nota', () => {
	const entries = [
		{ id: 'a', score: 500 },
		{ id: 'b', score: 920 },
		{ id: 'c', score: 80 },
		{ id: 'd', score: 400 }
	];
	const result = bestAndWorst(entries);
	assert.equal(result?.best.id, 'b');
	assert.equal(result?.worst.id, 'c');
});

test('bestAndWorst: empate fica com a primeira melhor e a última pior', () => {
	const entries = [
		{ id: 'a', score: 900 },
		{ id: 'b', score: 100 },
		{ id: 'c', score: 900 },
		{ id: 'd', score: 100 }
	];
	const result = bestAndWorst(entries);
	assert.equal(result?.best.id, 'a');
	assert.equal(result?.worst.id, 'd');
});

test('bestAndWorst: notas todas iguais ainda dão duas entradas diferentes', () => {
	const result = bestAndWorst([
		{ id: 'a', score: 700 },
		{ id: 'b', score: 700 }
	]);
	assert.equal(result?.best.id, 'a');
	assert.equal(result?.worst.id, 'b');
});

test('bestAndWorst: menos de duas notas não tem destaque', () => {
	assert.equal(bestAndWorst([]), null);
	assert.equal(bestAndWorst([{ score: 1000 }]), null);
});
