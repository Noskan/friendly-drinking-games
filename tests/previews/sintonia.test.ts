import assert from 'node:assert/strict';
import { test } from 'node:test';
import sintoniaData from '#lib/games/sintonia/data.json' with { type: 'json' };
import { SINTONIA_PREVIEW, sintoniaPreviewScript } from '#lib/games/sintonia/preview.ts';
import { pointsForGuess } from '#lib/games/sintonia/rules.ts';
import { stateAt } from '#lib/utils/scene.ts';

test('sintonia: espectro bate com o data.json e o destaque faz 4 pontos pelas regras', () => {
	const spectrum = sintoniaData.spectra.find((s) => s.id === SINTONIA_PREVIEW.spectrumId);
	assert.ok(spectrum, 'espectro da prévia existe no data.json');
	assert.equal(SINTONIA_PREVIEW.left, spectrum.left);
	assert.equal(SINTONIA_PREVIEW.right, spectrum.right);

	const { target, guesses, bullseye } = SINTONIA_PREVIEW;
	assert.equal(pointsForGuess(guesses[bullseye].value, target), 4);
	assert.equal(pointsForGuess(guesses[0].value, target), 0);
});

test('sintonia: roteiro', () => {
	const at = (ms: number) => stateAt(sintoniaPreviewScript, ms);
	const scene = (guesses: boolean, bands: boolean, score: boolean, hidden: boolean) => ({
		guesses,
		bands,
		score,
		hidden
	});
	assert.equal(sintoniaPreviewScript.cycle, 5400);
	assert.deepEqual(at(0), scene(false, false, false, true));
	assert.deepEqual(at(250), scene(false, false, false, false));
	assert.deepEqual(at(850), scene(true, false, false, false));
	assert.deepEqual(at(1850), scene(true, true, false, false));
	assert.deepEqual(at(2550), scene(true, true, true, false));
	assert.deepEqual(at(5000), scene(true, true, true, true));
	assert.deepEqual(sintoniaPreviewScript.final, scene(true, true, true, false));
});
