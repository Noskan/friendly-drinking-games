import assert from 'node:assert/strict';
import { test } from 'node:test';
import { missingText, secondsText, settingsText } from '#lib/games/paleta/text.ts';
import type { PaletaSalaSettings } from '#lib/games/paleta/types.ts';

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

test('settingsText: tempos da partida, e quem passa as rodadas quando é na mão', () => {
	const settings: PaletaSalaSettings = {
		mode: 'classico',
		rounds: 5,
		showMs: 5000,
		adjustMs: 10000,
		resultMs: 8000,
		manual: false
	};
	assert.equal(
		settingsText(settings, { memorizes: true, hostName: 'Ana' }),
		'5 rodadas · memorizar 5s · pintar 10s · revisão 8s'
	);
	assert.equal(
		settingsText({ ...settings, manual: true }, { memorizes: false, hostName: 'Ana' }),
		'5 rodadas · pintar 10s · Ana passa as rodadas'
	);
});
