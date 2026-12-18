import assert from 'node:assert/strict';
import { test } from 'node:test';
import { defineScript, stateAt } from '#lib/utils/scene.ts';

const script = defineScript({
	cycle: 1000,
	cues: [
		{ at: 0, state: 'a' },
		{ at: 300, state: 'b' },
		{ at: 700, state: 'c' }
	],
	final: 'c'
});

test('stateAt: último cue com at <= tempo', () => {
	assert.equal(stateAt(script, 0), 'a');
	assert.equal(stateAt(script, 299), 'a');
	assert.equal(stateAt(script, 300), 'b');
	assert.equal(stateAt(script, 999), 'c');
});

test('stateAt: dá a volta a cada ciclo, inclusive com tempo negativo', () => {
	assert.equal(stateAt(script, 1000), 'a');
	assert.equal(stateAt(script, 2350), 'b');
	assert.equal(stateAt(script, -1), 'c');
});

test('defineScript: recusa roteiros inválidos', () => {
	const ok = { at: 0, state: 1 };
	assert.throws(() => defineScript({ cycle: 100, cues: [], final: 1 }));
	assert.throws(() => defineScript({ cycle: 100, cues: [{ at: 10, state: 1 }], final: 1 }));
	assert.throws(() => defineScript({ cycle: 100, cues: [ok, { at: 50, state: 2 }, { at: 50, state: 3 }], final: 1 }));
	assert.throws(() => defineScript({ cycle: 100, cues: [ok, { at: 100, state: 2 }], final: 1 }));
	assert.throws(() => defineScript({ cycle: 0, cues: [ok], final: 1 }));
});
