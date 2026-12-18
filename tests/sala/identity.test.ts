import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CLIENT_ID_KEY, NAME_KEY, loadClientId, loadName, randomId, saveName } from '#lib/sala/identity.ts';
import type { KeyValueStorage } from '#lib/utils/storage.ts';

function fakeStorage() {
	const map = new Map<string, string>();
	const storage: KeyValueStorage = {
		getItem: (key) => map.get(key) ?? null,
		setItem: (key, value) => void map.set(key, value),
		removeItem: (key) => void map.delete(key)
	};
	return { map, get: () => storage };
}

test('loadClientId gera uma vez e depois reaproveita', () => {
	const st = fakeStorage();
	let made = 0;
	const make = () => `id${++made}`;
	assert.equal(loadClientId(st.get, make), 'id1');
	assert.equal(loadClientId(st.get, make), 'id1');
	assert.equal(made, 1);
	assert.equal(st.map.get(CLIENT_ID_KEY), 'id1');
});

test('loadClientId sem storage (ou com storage bloqueado) não quebra', () => {
	assert.equal(
		loadClientId(() => undefined, () => 'x'),
		'x'
	);
	const blocked = () => {
		throw new Error('SecurityError');
	};
	assert.equal(loadClientId(blocked, () => 'y'), 'y');
});

test('randomId: 32 hexadecimais, diferente a cada chamada', () => {
	const a = randomId();
	assert.match(a, /^[0-9a-f]{32}$/);
	assert.notEqual(randomId(), a);
});

test('loadName/saveName com limite e aparado', () => {
	const st = fakeStorage();
	assert.equal(loadName(st.get), '');
	saveName(st.get, '  Ana  ');
	assert.equal(loadName(st.get), 'Ana');
	st.map.set(NAME_KEY, 'a'.repeat(25));
	assert.equal(loadName(st.get), 'a'.repeat(20));
});
