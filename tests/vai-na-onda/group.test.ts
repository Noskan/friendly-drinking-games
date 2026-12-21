import assert from 'node:assert/strict';
import { test } from 'node:test';
import { answerKey, groupAnswers, groupLabel, sameAnswer } from '#lib/games/vai-na-onda/group.ts';

/** Respostas na ordem de chegada, ids "a", "b", "c"… */
const answers = (...texts: string[]) => texts.map((text, i) => ({ id: 'abcdefgh'[i]!, text }));
/** Quantos grupos saem das respostas. */
const groupCount = (...texts: string[]) => new Set(Object.values(groupAnswers(answers(...texts)))).size;

test('answerKey: sem acento, pontuação, artigo e plural', () => {
	assert.equal(answerKey('O Morango!'), 'morango');
	assert.equal(answerKey('maçãs'), 'maca');
	assert.equal(answerKey('umas laranjas maduras'), 'laranja madura');
	assert.equal(answerKey('o'), 'o');
	assert.equal(answerKey('gás'), 'gas');
});

test('sameAnswer: perdoa erro de digitação só em palavra de 6 letras ou mais', () => {
	assert.equal(sameAnswer('melancia', 'melansia'), true);
	assert.equal(sameAnswer('pato', 'gato'), false);
	assert.equal(sameAnswer('manga', 'manda'), false);
	assert.equal(sameAnswer('água', 'garrafa de água'), false);
	assert.equal(sameAnswer('Big Brother Brasil', 'big broter brazil'), true);
});

test('groupAnswers: junta as variações e separa o que é diferente', () => {
	assert.equal(groupCount('morango', 'Morango!', 'morangos', 'o morango'), 1);
	assert.equal(groupCount('maçã', 'maca', 'maçãs'), 1);
	assert.equal(groupCount('melancia', 'melansia'), 1);
	assert.equal(groupCount('pato', 'gato'), 2);
	assert.equal(groupCount('água', 'garrafa de água'), 2);
});

test('groupAnswers: transitivo, com o id de quem chegou primeiro', () => {
	assert.deepEqual(groupAnswers(answers('abcdefg', 'cereja', 'abcdefh', 'abcdefhh')), {
		a: 'g-a',
		b: 'g-b',
		c: 'g-a',
		d: 'g-a'
	});
});

test('groupLabel: o texto mais escrito, e no empate o primeiro', () => {
	assert.equal(groupLabel(['Morango!', 'morango', 'morango']), 'morango');
	assert.equal(groupLabel(['Maçã', 'maca']), 'Maçã');
});
