import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hsvToRgb8, scoreColors } from '#lib/games/paleta/color.ts';
import {
	PALETA_PREVIEW_CYCLE,
	PALETA_PREVIEW_FINAL,
	PALETA_PREVIEW_SCORE,
	PALETA_PREVIEW_STOP_HUE,
	PALETA_PREVIEW_TARGET,
	paletaPreviewAt
} from '#lib/games/paleta/preview.ts';

test('paleta: nota realista, calculada de verdade', () => {
	const guess = hsvToRgb8({ ...PALETA_PREVIEW_TARGET, h: PALETA_PREVIEW_STOP_HUE });
	assert.equal(PALETA_PREVIEW_SCORE, scoreColors(hsvToRgb8(PALETA_PREVIEW_TARGET), guess));
	assert.equal(PALETA_PREVIEW_SCORE, 925);
});

test('paleta: barra começa longe, para no ponto e dá a volta', () => {
	assert.equal(paletaPreviewAt(0).atStop, false);
	assert.deepEqual(paletaPreviewAt(1900), { hue: PALETA_PREVIEW_STOP_HUE, atStop: true });
	assert.equal(paletaPreviewAt(3000).atStop, false);
	assert.deepEqual(paletaPreviewAt(PALETA_PREVIEW_CYCLE + 1900), paletaPreviewAt(1900));
	assert.deepEqual(PALETA_PREVIEW_FINAL, { hue: PALETA_PREVIEW_STOP_HUE, atStop: true });
});
