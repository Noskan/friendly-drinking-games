import assert from 'node:assert/strict';
import { test } from 'node:test';
import caoData from '#lib/games/cao/data.json' with { type: 'json' };
import { CAO_PREVIEW, caoPreviewScript } from '#lib/games/cao/preview.ts';
import { matchesTruth } from '#lib/games/cao/rules.ts';
import { stateAt } from '#lib/utils/scene.ts';

test('caô: pergunta e resposta batem com o data.json e o caô não bate com a verdade', () => {
	const item = caoData.prompts.find((p) => p.id === CAO_PREVIEW.promptId);
	assert.ok(item, 'prompt da prévia existe no data.json');
	assert.equal(CAO_PREVIEW.prompt, item.prompt);
	assert.equal(CAO_PREVIEW.options[CAO_PREVIEW.truth].text, item.answer);
	assert.equal(CAO_PREVIEW.options[CAO_PREVIEW.truth].isTruth, true);
	assert.equal(CAO_PREVIEW.options[CAO_PREVIEW.fooled].isTruth, false);
	assert.equal(matchesTruth(CAO_PREVIEW.options[CAO_PREVIEW.fooled].text, item), false);
});

test('caô: roteiro', () => {
	const at = (ms: number) => stateAt(caoPreviewScript, ms);
	const scene = (picked: boolean, revealed: boolean, hidden: boolean) => ({ picked, revealed, hidden });
	assert.equal(caoPreviewScript.cycle, 5200);
	assert.deepEqual(at(0), scene(false, false, true));
	assert.deepEqual(at(250), scene(false, false, false));
	assert.deepEqual(at(1200), scene(true, false, false));
	assert.deepEqual(at(1950), scene(true, true, false));
	assert.deepEqual(at(4800), scene(true, true, true));
	assert.deepEqual(caoPreviewScript.final, scene(true, true, false));
});
