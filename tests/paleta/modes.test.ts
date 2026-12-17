import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createSeededRng } from '#lib/utils/seeded.ts';
import { hexToRgb8 } from '#lib/games/paleta/color.ts';
import {
	brasileiraoMode,
	classicMode,
	createFigurasMode,
	getModeByCodeIndex,
	marcasMode,
	MODES
} from '#lib/games/paleta/modes.ts';
import type { FiguraItem } from '#lib/games/paleta/types.ts';

const LIST = [
	{ id: 'internacional', name: 'Internacional', target: '#e5050f' },
	{ id: 'palmeiras', name: 'Palmeiras', target: '#006437' },
	{ id: 'bahia', name: 'Bahia', target: '#006cb5' }
];

const testMode = () =>
	createFigurasMode({
		id: 'brasileirao',
		codeIndex: 1,
		name: 'Teste',
		blurb: 'Teste',
		collection: 'escudos',
		figuras: LIST
	});

test('sorteio do clássico não muda (contrato do código da partida)', () => {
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

test('registro: Brasileirão é o modo 1 do código, sem memorização, até 10 rodadas', () => {
	assert.equal(new Set(MODES.map((m) => m.codeIndex)).size, MODES.length);
	assert.equal(getModeByCodeIndex(1)?.id, 'brasileirao');
	assert.equal(brasileiraoMode.maxRounds, 10);
	assert.equal(brasileiraoMode.timings.showMs, 0);
	assert.equal(brasileiraoMode.name, 'Brasileirão Série A');
});

test('registro: Marcas é o modo 2 do código, sem memorização, até 10 rodadas', () => {
	assert.equal(getModeByCodeIndex(2)?.id, 'marcas');
	assert.equal(marcasMode.maxRounds, 10);
	assert.equal(marcasMode.timings.showMs, 0);
	const { rounds } = marcasMode.draw(10, createSeededRng(3));
	assert.ok(rounds.every((r) => (r.item as FiguraItem).collection === 'marcas'));
});
