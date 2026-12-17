import assert from 'node:assert/strict';
import { test } from 'node:test';
import { validateSources } from './fontes.ts';

const ok = {
	id: 'internacional',
	name: 'Internacional',
	file: 'File:Escudo do Sport Club Internacional.svg',
	tones: ['#E30613']
};

test('aceita e normaliza', () => assert.deepEqual(validateSources([ok])[0]?.tones, ['#e30613']));

test('id duplicado', () => assert.throws(() => validateSources([ok, ok]), /duplicado/));

test('arquivo sem .svg', () =>
	assert.throws(() => validateSources([{ ...ok, file: 'File:X.png' }]), /internacional/));

test('excluded com tons', () =>
	assert.throws(() => validateSources([{ ...ok, excluded: 'só preto e branco' }])));

test('hex inválido', () => assert.throws(() => validateSources([{ ...ok, tones: ['vermelho'] }])));
