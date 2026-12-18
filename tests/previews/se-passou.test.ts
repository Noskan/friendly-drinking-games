import assert from 'node:assert/strict';
import { test } from 'node:test';
import sePassouData from '#lib/games/se-passou/data.json' with { type: 'json' };
import { SE_PASSOU_PREVIEW, sePassouPreviewScript } from '#lib/games/se-passou/preview.ts';
import { stateAt } from '#lib/utils/scene.ts';

test('se passou: resposta bate com o data.json e só o último chute passa', () => {
	const q = sePassouData.questions.find((x) => x.id === 'africa-paises-onu');
	assert.equal(SE_PASSOU_PREVIEW.answer, q?.answer);
	const values = SE_PASSOU_PREVIEW.guesses.map((g) => g.value);
	assert.deepEqual(values, [20, 35, 48, 60]);
	assert.deepEqual(SE_PASSOU_PREVIEW.guesses.map((g) => g.name), ['Ana', 'Bia', 'Caio', 'Duda']);
	assert.ok(values.slice(0, -1).every((v) => v < SE_PASSOU_PREVIEW.answer));
	assert.ok(values.at(-1)! > SE_PASSOU_PREVIEW.answer);
	assert.ok(values.every((v) => v <= SE_PASSOU_PREVIEW.max));
});

test('se passou: roteiro', () => {
	const at = (ms: number) => stateAt(sePassouPreviewScript, ms);
	assert.equal(sePassouPreviewScript.cycle, 5400);
	assert.deepEqual(at(0), { bars: 0, revealed: false, hidden: true });
	assert.deepEqual(at(250), { bars: 0, revealed: false, hidden: false });
	assert.equal(at(400).bars, 1);
	assert.equal(at(1000).bars, 2);
	assert.equal(at(1600).bars, 3);
	assert.deepEqual(at(2200), { bars: 4, revealed: false, hidden: false });
	assert.deepEqual(at(2900), { bars: 4, revealed: true, hidden: false });
	assert.deepEqual(at(5000), { bars: 4, revealed: true, hidden: true });
	assert.deepEqual(sePassouPreviewScript.final, { bars: 4, revealed: true, hidden: false });
});
