import assert from 'node:assert/strict';
import { test } from 'node:test';
import impostorData from '#lib/games/impostor/data.json' with { type: 'json' };
import { IMPOSTOR_PREVIEW, impostorPreviewScript } from '#lib/games/impostor/preview.ts';
import { stateAt } from '#lib/utils/scene.ts';

test('impostor: o par existe no data.json e só uma carta é diferente', () => {
	const { words, odd } = IMPOSTOR_PREVIEW;
	const common = words[odd === 0 ? 1 : 0];
	const fake = words[odd];
	assert.ok(words.every((w, i) => (i === odd ? w !== common : w === common)));
	assert.ok(
		impostorData.pairs.some((p) => (p.a === common && p.b === fake) || (p.a === fake && p.b === common)),
		'par da prévia não existe no data.json'
	);
});

test('impostor: roteiro', () => {
	const at = (ms: number) => stateAt(impostorPreviewScript, ms);
	assert.equal(impostorPreviewScript.cycle, 5600);
	assert.deepEqual(at(0), { open: 0, reveal: false });
	assert.equal(at(500).open, 1);
	assert.equal(at(1000).open, 2);
	assert.equal(at(1500).open, 3);
	assert.deepEqual(at(2000), { open: 4, reveal: false });
	assert.deepEqual(at(2500), { open: 4, reveal: true });
	assert.deepEqual(at(4800), { open: 0, reveal: false });
	assert.deepEqual(impostorPreviewScript.final, { open: 4, reveal: true });
});
