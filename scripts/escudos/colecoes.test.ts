import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getCollection } from './colecoes.ts';

test('cada coleção tem a própria curadoria e a própria saída', () => {
	const escudos = getCollection('escudos');
	const marcas = getCollection('marcas');
	const bandeiras = getCollection('bandeiras');
	assert.match(escudos.dataDir.pathname, /\/scripts\/escudos\/$/);
	assert.match(marcas.dataDir.pathname, /\/scripts\/marcas\/$/);
	assert.match(escudos.outDir.pathname, /\/src\/lib\/games\/paleta\/escudos\/$/);
	assert.match(marcas.outDir.pathname, /\/src\/lib\/games\/paleta\/marcas\/$/);
	assert.match(bandeiras.dataDir.pathname, /\/scripts\/bandeiras\/$/);
	assert.match(bandeiras.outDir.pathname, /\/src\/lib\/games\/paleta\/bandeiras\/$/);
});

test('coleção faltando ou desconhecida', () => {
	assert.throws(() => getCollection(undefined), /escudos, marcas ou bandeiras/);
	assert.throws(() => getCollection('carros'), /veio: carros/);
});
