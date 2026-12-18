import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cleanCustomPair, drawPair, pairKey } from '#lib/games/impostor/deal.ts';
import { createSeededRng } from '#lib/utils/seeded.ts';

test('pairKey ignora ordem, maiúsculas e espaços', () => {
	assert.equal(pairKey('Messi', 'CR7'), pairKey(' cr7', 'MESSI'));
	assert.notEqual(pairKey('Messi', 'CR7'), pairKey('Messi', 'Neymar'));
});

test('cleanCustomPair', () => {
	assert.deepEqual(cleanCustomPair(' Messi ', 'CR7'), { real: 'Messi', fake: 'CR7' });
	assert.equal(cleanCustomPair('', 'CR7'), null);
	assert.equal(cleanCustomPair('   ', 'CR7'), null);
	assert.equal(cleanCustomPair('messi', 'MESSI '), null);
	assert.equal(cleanCustomPair('a'.repeat(33), 'b'), null);
	assert.deepEqual(cleanCustomPair('a'.repeat(32), 'b'), { real: 'a'.repeat(32), fake: 'b' });
});

test('drawPair tira um par ainda não usado e zera quando acaba', () => {
	const pairs = [
		{ a: 'Alfa', b: 'Beta', category: 'x' },
		{ a: 'Gama', b: 'Delta', category: 'x' }
	];
	const first = drawPair(pairs, [pairKey('Alfa', 'Beta')], createSeededRng(1));
	assert.equal(first.pair.a, 'Gama');
	assert.deepEqual(first.used, [pairKey('Alfa', 'Beta'), pairKey('Gama', 'Delta')]);
	const again = drawPair(pairs, first.used, createSeededRng(1));
	assert.equal(again.used.length, 1);
	assert.equal(again.used[0], pairKey(again.pair.a, again.pair.b));
});
