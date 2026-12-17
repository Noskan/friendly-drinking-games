import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hexToRgb8 } from '#lib/games/paleta/color.ts';

test('hexToRgb8 lê #rrggbb', () => {
	assert.deepEqual(hexToRgb8('#e5050f'), [229, 5, 15]);
	assert.deepEqual(hexToRgb8('#00544d'), [0, 84, 77]);
});
