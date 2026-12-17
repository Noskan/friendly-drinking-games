import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getCollection } from './colecoes.ts';

test('cada coleção tem a própria curadoria e a própria saída', () => {
	const escudos = getCollection('escudos');
	const marcas = getCollection('marcas');
	assert.match(escudos.dataDir.pathname, /\/scripts\/escudos\/$/);
	assert.match(marcas.dataDir.pathname, /\/scripts\/marcas\/$/);
	assert.match(escudos.outDir.pathname, /\/src\/lib\/games\/paleta\/escudos\/$/);
	assert.match(marcas.outDir.pathname, /\/src\/lib\/games\/paleta\/marcas\/$/);
});

test('coleção faltando ou desconhecida', () => {
	assert.throws(() => getCollection(undefined), /escudos ou marcas/);
	assert.throws(() => getCollection('bandeiras'), /bandeiras/);
});
