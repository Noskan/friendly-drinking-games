import assert from 'node:assert/strict';
import { test } from 'node:test';
import data from '#lib/games/meia-palavra/data.json' with { type: 'json' };
import { matchesAnswer } from '#lib/games/meia-palavra/match.ts';
import { MEIA_PALAVRA_PREVIEW, meiaPalavraPreviewScript } from '#lib/games/meia-palavra/preview.ts';
import { stateAt } from '#lib/utils/scene.ts';

test('meia palavra: frase do data.json, com uma resposta que vale e outra que não', () => {
	const { phraseId, start, answer, categoryName, answers } = MEIA_PALAVRA_PREVIEW;
	const phrase = data.phrases.find((p) => p.id === phraseId);
	assert.ok(phrase, 'frase da prévia existe no data.json');
	assert.deepEqual([start, answer], [phrase.start, phrase.answer]);
	assert.equal(categoryName, data.categories.find((c) => c.id === phrase.category)?.name);
	for (const { text, correct } of answers) assert.equal(matchesAnswer(text, phrase), correct, text);
	assert.deepEqual(answers.map((a) => a.correct), [true, false]);
});

test('meia palavra: roteiro', () => {
	const at = (ms: number) => stateAt(meiaPalavraPreviewScript, ms);
	const scene = (answered: boolean, revealed: boolean, hidden: boolean) => ({ answered, revealed, hidden });
	assert.equal(meiaPalavraPreviewScript.cycle, 5200);
	assert.deepEqual(at(0), scene(false, false, true));
	assert.deepEqual(at(250), scene(false, false, false));
	assert.deepEqual(at(1000), scene(true, false, false));
	assert.deepEqual(at(2000), scene(true, true, false));
	assert.deepEqual(at(4800), scene(true, true, true));
	assert.deepEqual(meiaPalavraPreviewScript.final, scene(true, true, false));
});
