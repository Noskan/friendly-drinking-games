import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hexToRgb8, hsvToRgb8, rgb8ToHsv } from '#lib/games/paleta/color.ts';
import type { Rgb8 } from '#lib/games/paleta/types.ts';

test('hexToRgb8 lê #rrggbb', () => {
	assert.deepEqual(hexToRgb8('#e5050f'), [229, 5, 15]);
	assert.deepEqual(hexToRgb8('#00544d'), [0, 84, 77]);
});

test('rgb8ToHsv: cores puras e cinza', () => {
	assert.deepEqual(rgb8ToHsv([255, 0, 0]), { h: 0, s: 1, v: 1 });
	assert.deepEqual(rgb8ToHsv([0, 0, 255]), { h: 240, s: 1, v: 1 });
	assert.deepEqual(rgb8ToHsv([255, 0, 255]), { h: 300, s: 1, v: 1 });
	assert.deepEqual(rgb8ToHsv([128, 128, 128]), { h: 0, s: 0, v: 128 / 255 });
	assert.deepEqual(rgb8ToHsv([0, 0, 0]), { h: 0, s: 0, v: 0 });
});

test('rgb8ToHsv desfaz hsvToRgb8', () => {
	const colors: Rgb8[] = [
		[229, 5, 15],
		[0, 84, 77],
		[0, 108, 181],
		[156, 87, 95],
		[254, 139, 48]
	];
	for (const rgb of colors) {
		const hsv = rgb8ToHsv(rgb);
		assert.ok(hsv.h >= 0 && hsv.h < 360, `matiz fora da faixa: ${hsv.h}`);
		assert.deepEqual(hsvToRgb8(hsv), rgb);
	}
});
