import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createSeededRng } from '#lib/utils/seeded.ts';
import { hexToRgb8, rgb8ToHsv } from '#lib/games/paleta/color.ts';
import { DEMO_CYCLE_MS, demoHue, demoStops, HUE_MAX, pickDemo } from '#lib/games/paleta/demo.ts';
import { classicMode, createFigurasMode } from '#lib/games/paleta/modes.ts';

const TARGETS = [0, 12, 59, 60, 120, 180, 240, 299, 300, 340, 359];

test('demoStops: um ponto de cada lado quando cabe', () => {
	const [far1, far2] = demoStops(180);
	assert.ok(far1 < 180 && far2 > 180);
	assert.ok(180 - far1 >= 60 && far2 - 180 >= 60);
});

test('demoStops: perto da ponta, os dois pontos ficam do lado comprido', () => {
	const [a1, a2] = demoStops(10);
	assert.ok(a1 > 10 && a2 > 10);
	const [b1, b2] = demoStops(350);
	assert.ok(b1 < 350 && b2 < 350);
});

test('demoStops: pontos dentro da barra e longe da cor certa', () => {
	for (const target of TARGETS) {
		for (const far of demoStops(target)) {
			assert.ok(far >= 0 && far <= HUE_MAX, `alvo ${target}: ${far} fora da barra`);
			assert.ok(Math.abs(far - target) >= 60, `alvo ${target}: ${far} perto demais`);
		}
	}
});

test('demoHue: começa longe e para na cor certa', () => {
	const target = 210;
	assert.equal(demoHue(0, target), demoStops(target)[0]);
	// Depois da primeira ida, segura na cor certa.
	assert.equal(demoHue(1800, target), target);
	assert.equal(demoHue(2200, target), target);
});

test('demoHue: em loop, sem saltos e dentro da barra', () => {
	for (const target of TARGETS) {
		let previous = demoHue(0, target);
		for (let t = 10; t <= DEMO_CYCLE_MS * 2; t += 10) {
			const hue = demoHue(t, target);
			assert.ok(hue >= 0 && hue <= HUE_MAX, `alvo ${target}, ${t}ms: ${hue}`);
			assert.ok(Math.abs(hue - previous) < 5, `alvo ${target}, ${t}ms: salto de ${previous} para ${hue}`);
			previous = hue;
		}
		assert.equal(demoHue(DEMO_CYCLE_MS + 700, target), demoHue(700, target));
	}
});

test('demoHue: cor na ponta da faixa (359,x) fica na barra', () => {
	assert.equal(demoHue(2000, 359.6), HUE_MAX);
});

test('pickDemo: clássico sorteia uma cor da faixa do jogo', () => {
	const { item, target } = pickDemo(classicMode, createSeededRng(5));
	assert.equal(item, undefined);
	assert.ok(target.s >= 0.19 && target.v >= 0.24);
});

test('pickDemo: modo de figura traz a figura e a cor dela', () => {
	const mode = createFigurasMode({
		id: 'brasileirao',
		codeIndex: 1,
		name: 'Teste',
		blurb: 'Teste',
		collection: 'escudos',
		figuras: [{ id: 'internacional', name: 'Internacional', target: '#e5050f' }]
	});
	const demo = pickDemo(mode, createSeededRng(1));
	assert.deepEqual(demo.item, { collection: 'escudos', id: 'internacional' });
	assert.deepEqual(demo.target, rgb8ToHsv(hexToRgb8('#e5050f')));
});
