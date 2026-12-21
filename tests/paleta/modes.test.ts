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

const FLAGS = [
	{ id: 'brasil-verde', name: 'Brasil', group: 'brasil', target: '#009440' },
	{ id: 'brasil-amarelo', name: 'Brasil', group: 'brasil', target: '#ffcb00' },
	{ id: 'brasil-azul', name: 'Brasil', group: 'brasil', target: '#302681' },
	{ id: 'japao-vermelho', name: 'Japão', group: 'japao', target: '#bc002d' },
	{ id: 'suecia-azul', name: 'Suécia', group: 'suecia', target: '#005293' },
	{ id: 'suecia-amarelo', name: 'Suécia', group: 'suecia', target: '#fecb00' }
];

const flagsMode = () =>
	createFigurasMode({ id: 'bandeiras', name: 'Teste', blurb: 'Teste', collection: 'bandeiras', figuras: FLAGS });

test('grupos: máximo de rodadas conta grupos, não figuras', () => {
	assert.equal(flagsMode().maxRounds, 3);
});

test('grupos: nunca duas figuras do mesmo grupo na partida', () => {
	for (let seed = 1; seed <= 200; seed++) {
		const { rounds } = flagsMode().draw(3, createSeededRng(seed));
		assert.deepEqual(rounds.map((r) => r.label).sort(), ['Brasil', 'Japão', 'Suécia']);
	}
});

test('grupos: toda cor pode sair, e cada grupo tem a mesma chance', () => {
	const ids = new Map<string, number>();
	const names = new Map<string, number>();
	for (let seed = 1; seed <= 3000; seed++) {
		const round = flagsMode().draw(1, createSeededRng(seed)).rounds[0];
		assert.ok(round?.label);
		const { id } = round.item as FiguraItem;
		ids.set(id, (ids.get(id) ?? 0) + 1);
		names.set(round.label, (names.get(round.label) ?? 0) + 1);
	}
	assert.equal(ids.size, FLAGS.length);
	for (const [name, count] of names) assert.ok(count > 800 && count < 1200, `${name}: ${count} de 3000`);
});

test('createModes: Clássico, Brasileirão, Marcas, Bandeiras e Pokémon, nessa ordem, com as listas dadas', () => {
	const modes = createModes({
		escudos: LIST,
		marcas: LIST.slice(0, 2),
		bandeiras: FLAGS,
		pokemon: LIST.slice(0, 1)
	});
	assert.deepEqual(
		modes.map((m) => m.id),
		['classico', 'brasileirao', 'marcas', 'bandeiras', 'pokemon']
	);
	assert.equal(findMode(modes, 'brasileirao')?.maxRounds, 3);
	assert.equal(findMode(modes, 'marcas')?.maxRounds, 2);
	assert.equal(findMode(modes, 'bandeiras')?.maxRounds, 3);
	assert.equal(findMode(modes, 'pokemon')?.maxRounds, 1);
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

test('catálogo: Bandeiras sem memorização, dez países diferentes em dez rodadas', () => {
	const mode = getMode('bandeiras');
	assert.equal(mode.maxRounds, 10);
	assert.equal(mode.timings.showMs, 0);
	assert.equal(mode.name, 'Bandeiras');
	for (let seed = 1; seed <= 100; seed++) {
		const { rounds } = mode.draw(10, createSeededRng(seed));
		assert.equal(new Set(rounds.map((r) => r.label)).size, 10);
		assert.ok(rounds.every((r) => (r.item as FiguraItem).collection === 'bandeiras'));
	}
});

test('catálogo: 50 países, e o nome não entrega a cor', () => {
	const { bandeiras } = PALETA_FIGURAS;
	assert.equal(new Set(bandeiras.map((b) => b.group)).size, 50);
	const brasil = bandeiras.filter((b) => b.group === 'brasil');
	assert.deepEqual(brasil.map((b) => b.id).sort(), ['brasil-amarelo', 'brasil-azul', 'brasil-verde']);
	// O nome é só o país do grupo ("Cabo Verde" = cabo-verde), sem a cor da figura.
	const slug = (name: string) =>
		name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replaceAll(' ', '-');
	for (const { id, name, group } of bandeiras) assert.equal(slug(name), group, id);
});

test('catálogo: Pokémon sem memorização, 50 Pokémon diferentes, até 10 por partida', () => {
	const mode = getMode('pokemon');
	assert.equal(mode.maxRounds, 10);
	assert.equal(mode.timings.showMs, 0);
	assert.equal(mode.name, 'Pokémon');
	assert.equal(new Set(PALETA_FIGURAS.pokemon.map((p) => p.name)).size, 50);
	const { rounds } = mode.draw(10, createSeededRng(9));
	assert.equal(new Set(rounds.map((r) => r.label)).size, 10);
	assert.ok(rounds.every((r) => (r.item as FiguraItem).collection === 'pokemon'));
});

test('catálogo: Clássico com memorização de 5s e os cinco modos registrados', () => {
	assert.deepEqual(getMode('classico').timings, { countMs: 4000, showMs: 5000 });
	assert.equal(MODES.length, 5);
});
