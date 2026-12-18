import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createSeededRng } from '#lib/utils/seeded.ts';
import { hexToRgb8 } from '#lib/games/paleta/color.ts';
import { getMode, MODES, PALETA_FIGURAS } from '#lib/games/paleta/catalog.ts';
import { classicMode, createFigurasMode, createModes, findMode } from '#lib/games/paleta/modes.ts';
import type { FiguraItem } from '#lib/games/paleta/types.ts';

const LIST = [
	{ id: 'internacional', name: 'Internacional', target: '#e5050f' },
	{ id: 'palmeiras', name: 'Palmeiras', target: '#006437' },
	{ id: 'bahia', name: 'Bahia', target: '#006cb5' }
];

const testMode = () =>
	createFigurasMode({
		id: 'brasileirao',
		name: 'Teste',
		blurb: 'Teste',
		collection: 'escudos',
		figuras: LIST
	});

test('sorteio do clássico com a mesma semente não muda', () => {
	const { rounds, starts } = classicMode.draw(2, createSeededRng(12345));
	assert.deepEqual(
		rounds.map((r) => r.target),
		[
			[156, 87, 95],
			[254, 139, 48]
		]
	);
	assert.deepEqual(starts[0], { h: 294.45638850331306, s: 0.6075426954776049, v: 0.5106038953526877 });
});

test('figuras: máximo de rodadas limitado pela lista', () => {
	assert.equal(testMode().maxRounds, 3);
});

test('figuras: mesma semente, mesmas rodadas e mesmas barras', () => {
	const a = testMode().draw(3, createSeededRng(99));
	const b = testMode().draw(3, createSeededRng(99));
	assert.deepEqual(a, b);
	assert.equal(a.starts.length, 3);
});

test('figuras: rodada leva cor-alvo, nome e id da figura, sem repetir', () => {
	const { rounds } = testMode().draw(3, createSeededRng(7));
	const ids = rounds.map((r) => (r.item as FiguraItem).id);
	assert.equal(new Set(ids).size, 3);
	for (const round of rounds) {
		const figura = LIST.find((e) => e.id === (round.item as FiguraItem).id);
		assert.ok(figura);
		assert.deepEqual(round.target, hexToRgb8(figura.target));
		assert.equal(round.label, figura.name);
		assert.deepEqual(round.item, { collection: 'escudos', id: figura.id });
	}
});

test('figuras: barras começam na faixa do jogo', () => {
	for (const { h, s, v } of testMode().draw(3, createSeededRng(5)).starts) {
		assert.ok(h >= 0 && h < 360 && s >= 0.2 && s <= 1 && v >= 0.25 && v <= 1);
	}
});

test('createModes: Clássico, Brasileirão e Marcas, nessa ordem, com as listas dadas', () => {
	const modes = createModes({ escudos: LIST, marcas: LIST.slice(0, 2) });
	assert.deepEqual(
		modes.map((m) => m.id),
		['classico', 'brasileirao', 'marcas']
	);
	assert.equal(findMode(modes, 'brasileirao')?.maxRounds, 3);
	assert.equal(findMode(modes, 'marcas')?.maxRounds, 2);
	assert.equal(findMode(modes, 'xadrez' as never), undefined);
});

test('catálogo: Brasileirão sem memorização, até 10 rodadas', () => {
	const mode = getMode('brasileirao');
	assert.equal(mode.maxRounds, 10);
	assert.equal(mode.timings.showMs, 0);
	assert.equal(mode.name, 'Brasileirão Série A');
	assert.ok(PALETA_FIGURAS.escudos.length >= 10);
});

test('catálogo: Marcas sem memorização, até 10 rodadas', () => {
	const mode = getMode('marcas');
	assert.equal(mode.maxRounds, 10);
	assert.equal(mode.timings.showMs, 0);
	const { rounds } = mode.draw(10, createSeededRng(3));
	assert.ok(rounds.every((r) => (r.item as FiguraItem).collection === 'marcas'));
});

test('catálogo: Clássico com memorização de 5s e os três modos registrados', () => {
	assert.deepEqual(getMode('classico').timings, { countMs: 4000, showMs: 5000 });
	assert.equal(MODES.length, 3);
});
