import assert from 'node:assert/strict';
import { test } from 'node:test';
import { validateFiguras, type Figura } from '../../src/lib/games/paleta/validarFiguras.ts';

const inter: Figura = {
	id: 'internacional',
	name: 'Internacional',
	target: '#e30613',
	source: { file: 'File:X.svg', url: 'https://u/x.svg', license: 'Public domain', author: 'SCI' }
};

test('válido', () => assert.equal(validateFiguras('escudos', [inter], ['internacional']).length, 1));

test('vazia', () => assert.throws(() => validateFiguras('escudos', [], []), /vazia/));

test('duplicado', () => assert.throws(() => validateFiguras('escudos', [inter, inter], ['internacional'])));

test('hex maiúsculo', () =>
	assert.throws(() => validateFiguras('escudos', [{ ...inter, target: '#E30613' }], ['internacional'])));

test('sem SVG', () => assert.throws(() => validateFiguras('escudos', [inter], []), /sem SVG/));

test('mesmo grupo: mesmo nome', () => {
	const verde: Figura = { ...inter, id: 'brasil-verde', name: 'Brasil', group: 'brasil' };
	const azul: Figura = { ...verde, id: 'brasil-azul' };
	const ids = ['brasil-verde', 'brasil-azul'];
	assert.equal(validateFiguras('bandeiras', [verde, azul], ids).length, 2);
	assert.throws(() => validateFiguras('bandeiras', [verde, { ...azul, name: 'Brazil' }], ids), /grupo brasil/);
});
