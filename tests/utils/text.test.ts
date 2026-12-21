import assert from 'node:assert/strict';
import { test } from 'node:test';
import { drawQuestion, emptyHistory } from '#lib/games/se-passou/draw.ts';
import { formatSeconds } from '#lib/utils/format.ts';
import { createSeededRng } from '#lib/utils/seeded.ts';
import { editDistance, normalizeText } from '#lib/utils/text.ts';

test('normalizeText: sem acento, caixa, pontuação e espaço sobrando', () => {
	assert.equal(normalizeText('  É PRA "já"!  '), 'e pra ja');
	assert.equal(normalizeText('🤷'), '');
});

test('editDistance: trocar, pôr, tirar ou inverter vizinhas custa 1', () => {
	assert.equal(editDistance('morango', 'morangos'), 1);
	assert.equal(editDistance('abc', 'acb'), 1);
	assert.equal(editDistance('pato', 'gato'), 1);
	assert.equal(editDistance('', 'abc'), 3);
	assert.equal(editDistance('igual', 'igual'), 0);
});

test('formatSeconds: uma casa, com vírgula', () => {
	assert.equal(formatSeconds(9900), '9,9');
	assert.equal(formatSeconds(18501), '18,6');
});

test('drawQuestion: serve para qualquer item com id e categoria, e devolve o item inteiro', () => {
	const phrases = [
		{ id: 'a', category: 'x', start: 'Casa de ferreiro,' },
		{ id: 'b', category: 'y', start: 'Deus ajuda' }
	];
	const { question, history } = drawQuestion(phrases, emptyHistory(), createSeededRng(1));
	const start: string = question.start;
	assert.ok(phrases.some((p) => p.start === start));
	assert.deepEqual(history.used, [question.id]);
});
