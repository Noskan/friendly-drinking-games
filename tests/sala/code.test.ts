import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createSeededRng } from '#lib/utils/seeded.ts';
import { generateRoomCode, normalizeRoomCode } from '#lib/sala/code.ts';

test('generateRoomCode: 4 letras do alfabeto, sem I e O', () => {
	for (let seed = 0; seed < 50; seed++) {
		assert.match(generateRoomCode(createSeededRng(seed)), /^[A-HJ-NP-Z]{4}$/);
	}
});

test('normalizeRoomCode aceita minúsculas, espaços e hífens', () => {
	assert.equal(normalizeRoomCode(' kq-uw '), 'KQUW');
	assert.equal(normalizeRoomCode('KQU'), null);
	assert.equal(normalizeRoomCode('KQUWX'), null);
	assert.equal(normalizeRoomCode('KQUI'), null);
});
