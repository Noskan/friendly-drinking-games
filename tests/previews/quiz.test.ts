import assert from 'node:assert/strict';
import { test } from 'node:test';
import quizData from '#lib/games/quiz/data.json' with { type: 'json' };
import { QUIZ_PREVIEW, quizPreviewScript } from '#lib/games/quiz/preview.ts';
import { stateAt } from '#lib/utils/scene.ts';

test('quiz: pergunta e resposta batem com o data.json', () => {
	const q = quizData.questions.find((x) => x.question === QUIZ_PREVIEW.question);
	assert.ok(q, 'pergunta da prévia não existe no data.json');
	assert.equal(QUIZ_PREVIEW.options[QUIZ_PREVIEW.right], q.options[q.answer]);
	assert.notEqual(QUIZ_PREVIEW.options[QUIZ_PREVIEW.wrong], q.options[q.answer]);
	for (const option of QUIZ_PREVIEW.options) assert.ok(q.options.includes(option));
});

test('quiz: roteiro', () => {
	const at = (ms: number) => stateAt(quizPreviewScript, ms);
	assert.equal(quizPreviewScript.cycle, 4800);
	assert.equal(at(0), 'blank');
	assert.equal(at(250), 'idle');
	assert.equal(at(1200), 'press');
	assert.equal(at(1450), 'wrong');
	assert.equal(at(2100), 'reveal');
	assert.equal(at(4400), 'fade');
	assert.equal(at(4800 + 1300), 'press');
	assert.equal(quizPreviewScript.final, 'reveal');
});
