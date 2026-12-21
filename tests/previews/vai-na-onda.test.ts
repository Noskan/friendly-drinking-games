import assert from 'node:assert/strict';
import { test } from 'node:test';
import data from '#lib/games/vai-na-onda/data.json' with { type: 'json' };
import { groupAnswers } from '#lib/games/vai-na-onda/group.ts';
import { VAI_NA_ONDA_PREVIEW, vaiNaOndaPreviewScript } from '#lib/games/vai-na-onda/preview.ts';
import { stateAt } from '#lib/utils/scene.ts';

test('vai na onda: pergunta do data.json, duas respostas que se juntam e uma sozinha', () => {
	const { promptId, categoryName, prompt, answers } = VAI_NA_ONDA_PREVIEW;
	const found = data.prompts.find((p) => p.id === promptId);
	assert.ok(found, 'pergunta da prévia existe no data.json');
	assert.equal(prompt, found.text);
	assert.equal(categoryName, data.categories.find((c) => c.id === found.category)?.name);
	const groups = groupAnswers(answers.map((a) => ({ id: a.name, text: a.text })));
	assert.deepEqual(Object.values(groups), ['g-Bia', 'g-Bia', 'g-Tati']);
});

test('vai na onda: roteiro', () => {
	const at = (ms: number) => stateAt(vaiNaOndaPreviewScript, ms);
	const scene = (answered: boolean, grouped: boolean, hidden: boolean) => ({ answered, grouped, hidden });
	assert.equal(vaiNaOndaPreviewScript.cycle, 5200);
	assert.deepEqual(at(0), scene(false, false, true));
	assert.deepEqual(at(250), scene(false, false, false));
	assert.deepEqual(at(1000), scene(true, false, false));
	assert.deepEqual(at(2200), scene(true, true, false));
	assert.deepEqual(at(4800), scene(true, true, true));
	assert.deepEqual(vaiNaOndaPreviewScript.final, scene(true, true, false));
});
