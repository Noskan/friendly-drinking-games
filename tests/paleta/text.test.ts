import assert from 'node:assert/strict';
import { test } from 'node:test';
import { missingText, secondsText } from '#lib/games/paleta/text.ts';

test('missingText: nomes até 3 pessoas, depois só a conta', () => {
	assert.equal(missingText([]), '');
	assert.equal(missingText(['Beto']), 'Falta Beto');
	assert.equal(missingText(['Beto', 'Lia']), 'Faltam Beto e Lia');
	assert.equal(missingText(['Ana', 'Beto', 'Lia']), 'Faltam Ana, Beto e Lia');
	assert.equal(missingText(['Ana', 'Beto', 'Caio', 'Lia']), 'Faltam 4 pessoas');
});

test('secondsText: singular e plural', () => {
	assert.equal(secondsText(1000), '1 segundo');
	assert.equal(secondsText(5000), '5 segundos');
});
