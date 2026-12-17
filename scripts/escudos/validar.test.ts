import assert from 'node:assert/strict';
import { test } from 'node:test';
import { validateEscudos, type Escudo } from '../../src/lib/games/paleta/escudos/validar.ts';

const inter: Escudo = {
	id: 'internacional',
	name: 'Internacional',
	target: '#e30613',
	source: { file: 'File:X.svg', url: 'https://u/x.svg', license: 'Public domain', author: 'SCI' }
};

test('válido', () => assert.equal(validateEscudos([inter], ['internacional']).length, 1));

test('vazia', () => assert.throws(() => validateEscudos([], []), /vazia/));

test('duplicado', () => assert.throws(() => validateEscudos([inter, inter], ['internacional'])));

test('hex maiúsculo', () =>
	assert.throws(() => validateEscudos([{ ...inter, target: '#E30613' }], ['internacional'])));

test('sem SVG', () => assert.throws(() => validateEscudos([inter], []), /sem SVG/));
