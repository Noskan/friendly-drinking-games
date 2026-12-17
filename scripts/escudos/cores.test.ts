import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
	deltaE2000,
	forgottenTones,
	groupTones,
	isChromatic,
	missingTones,
	normalizeHex,
	toLab,
	type Lab
} from './cores.ts';

function near(actual: Lab, expected: Lab, tolerance: number): void {
	for (const key of ['L', 'a', 'b'] as const) {
		assert.ok(
			Math.abs(actual[key] - expected[key]) < tolerance,
			`${key}: esperado ${expected[key]}, veio ${actual[key]}`
		);
	}
}

test('normalizeHex', () => {
	assert.equal(normalizeHex('#F00'), '#ff0000');
	assert.equal(normalizeHex('#E30613'), '#e30613');
	assert.equal(normalizeHex('red'), null);
	assert.equal(normalizeHex('#12345'), null);
});

test('toLab', () => {
	near(toLab('#ffffff'), { L: 100, a: 0, b: 0 }, 1e-2);
	near(toLab('#ff0000'), { L: 53.2408, a: 80.0925, b: 67.2032 }, 1e-2);
});

test('deltaE2000 (pares de Sharma)', () => {
	assert.ok(
		Math.abs(deltaE2000({ L: 50, a: 2.6772, b: -79.7751 }, { L: 50, a: 0, b: -82.7485 }) - 2.0425) <
			1e-4
	);
	assert.ok(
		Math.abs(deltaE2000({ L: 50, a: 2.5, b: 0 }, { L: 73, a: 25, b: -18 }) - 27.1492) < 1e-4
	);
});

test('isChromatic', () => {
	assert.equal(isChromatic('#e30613'), true);
	for (const c of ['#ffffff', '#111111', '#808080']) assert.equal(isChromatic(c), false);
});

test('groupTones', () => {
	assert.deepEqual(groupTones(['#e30613', '#ffffff', '#e20714']), [
		['#e30613', '#e20714'],
		['#ffffff']
	]);
});

test('forgottenTones', () => {
	assert.deepEqual(forgottenTones(['#e30613', '#e20714', '#ffffff'], ['#e30613']), ['#e20714']);
});

test('missingTones', () => {
	assert.deepEqual(missingTones(['#e5050f', '#ffffff'], ['#aaaaaa', '#e5050f']), ['#aaaaaa']);
	assert.deepEqual(missingTones(['#e5050f'], ['#e5050f']), []);
});
