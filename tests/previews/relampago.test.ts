import assert from 'node:assert/strict';
import { test } from 'node:test';
import { RELAMPAGO_PREVIEW, relampagoPreviewScript } from '#lib/games/relampago/preview.ts';
import { formatResult, provaLosers, PROVAS } from '#lib/games/relampago/rules.ts';
import { stateAt } from '#lib/utils/scene.ts';

test('relâmpago: sinal verde com textos e perdedor das regras', () => {
	const { prova, entries } = RELAMPAGO_PREVIEW;
	assert.equal(prova, PROVAS.sinal.name);
	const outcomes = entries.map((e) => ({ id: e.name, sent: true, value: e.value }));
	assert.deepEqual(provaLosers('sinal', outcomes), ['Tati'], 'só quem queimou perde');
	for (const e of entries) {
		assert.equal(e.text, formatResult('sinal', { sent: true, value: e.value }));
		assert.equal(e.lost, e.value === null);
	}
});

test('relâmpago: roteiro', () => {
	const at = (ms: number) => stateAt(relampagoPreviewScript, ms);
	const scene = (step: 'wait' | 'go' | 'result', hidden: boolean) => ({ step, hidden });
	assert.equal(relampagoPreviewScript.cycle, 5600);
	assert.deepEqual(at(0), scene('wait', true));
	assert.deepEqual(at(250), scene('wait', false));
	assert.deepEqual(at(1700), scene('go', false));
	assert.deepEqual(at(2500), scene('result', false));
	assert.deepEqual(at(5200), scene('result', true));
	assert.deepEqual(relampagoPreviewScript.final, scene('result', false));
});
