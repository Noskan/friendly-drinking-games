import assert from 'node:assert/strict';
import { test } from 'node:test';
import sePassouData from '#lib/games/se-passou/data.json' with { type: 'json' };
import { CHUTOMETRO_PREVIEW, chutometroPreviewScript } from '#lib/games/chutometro/preview.ts';
import { roundLosers } from '#lib/games/chutometro/rules.ts';
import { stateAt } from '#lib/utils/scene.ts';

test('chutômetro: resposta bate com o data.json e o perdedor é o das regras', () => {
	const q = sePassouData.questions.find((x) => x.id === 'guerra-cem-anos-duracao');
	assert.equal(CHUTOMETRO_PREVIEW.answer, q?.answer);
	const { guesses, answer, min, max, loser } = CHUTOMETRO_PREVIEW;
	assert.deepEqual(
		guesses.map((g) => [g.name, g.value]),
		[
			['Ana', 100],
			['Bia', 112],
			['Caio', 120]
		]
	);
	const byName = Object.fromEntries(guesses.map((g) => [g.name, g.value]));
	assert.deepEqual(roundLosers(Object.keys(byName), byName, answer), [guesses[loser]!.name]);
	// O maior chute não é o que perde: a graça da prévia.
	assert.notEqual(guesses[loser]!.value, Math.max(...guesses.map((g) => g.value)));
	assert.ok([...guesses.map((g) => g.value), answer].every((v) => v > min && v < max));
});

test('chutômetro: roteiro', () => {
	const at = (ms: number) => stateAt(chutometroPreviewScript, ms);
	const scene = (guesses: boolean, answer: boolean, loser: boolean, hidden: boolean) => ({
		guesses,
		answer,
		loser,
		hidden
	});
	assert.equal(chutometroPreviewScript.cycle, 5400);
	assert.deepEqual(at(0), scene(false, false, false, true));
	assert.deepEqual(at(250), scene(false, false, false, false));
	assert.deepEqual(at(700), scene(true, false, false, false));
	assert.deepEqual(at(1700), scene(true, true, false, false));
	assert.deepEqual(at(2500), scene(true, true, true, false));
	assert.deepEqual(at(5000), scene(true, true, true, true));
	assert.deepEqual(chutometroPreviewScript.final, scene(true, true, true, false));
});
