import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hexToRgb8, hsvToRgb8, rgb8ToHsv, scoreColors } from '#lib/games/paleta/color.ts';
import type { PaletaFiguras } from '#lib/games/paleta/modes.ts';
import { createPaletaModule } from '#lib/games/paleta/module.ts';
import type {
	Hsv,
	PaletaSalaAction,
	PaletaSalaSettings,
	PaletaSalaState,
	Rgb8
} from '#lib/games/paleta/types.ts';
import type { Viewer } from '#lib/sala/module.ts';
import { isRoomGameId } from '#lib/sala/protocol.ts';
import { createSeededRng } from '#lib/utils/seeded.ts';

const FIGURAS: PaletaFiguras = {
	escudos: [
		{ id: 'alfa', name: 'Alfa', target: '#d01020' },
		{ id: 'beta', name: 'Beta', target: '#1040c0' },
		{ id: 'gama', name: 'Gama', target: '#108040' }
	],
	marcas: [
		{ id: 'um', name: 'Um', target: '#e0a010' },
		{ id: 'dois', name: 'Dois', target: '#8020a0' },
		{ id: 'tres', name: 'Três', target: '#20a0a0' }
	],
	bandeiras: [
		{ id: 'norte-azul', name: 'Norte', group: 'norte', target: '#1040c0' },
		{ id: 'norte-verde', name: 'Norte', group: 'norte', target: '#108040' },
		{ id: 'sul-azul', name: 'Sul', group: 'sul', target: '#2050d0' },
		{ id: 'leste-vermelho', name: 'Leste', group: 'leste', target: '#d01020' }
	]
};

const mod = createPaletaModule(FIGURAS);
const ctx = (now: number) => ({ rng: createSeededRng(7), now });
const by = (id: string): Viewer => ({ id, isHost: id === 'a' });
const PLAYERS = [
	{ id: 'a', name: 'Ana' },
	{ id: 'b', name: 'Beto' },
	{ id: 'c', name: 'Caio' }
];
const CLASSIC: PaletaSalaSettings = { mode: 'classico', rounds: 3, showMs: 5000, adjustMs: 10000 };

// Clássico começando em 1000: contagem até 5000, memorização até 10000, pintar até 20000 (prazo).
const start = (settings: PaletaSalaSettings = CLASSIC): PaletaSalaState =>
	mod.start(PLAYERS, settings, { ...ctx(1000), carry: undefined });

const RED: Hsv = { h: 0, s: 1, v: 1 };
const BLUE: Hsv = { h: 240, s: 1, v: 1 };
const lock = (guess: Hsv = RED, round = 0): PaletaSalaAction => ({ type: 'lock', round, guess });
const close = (round = 0): PaletaSalaAction => ({ type: 'close', round });

function act(s: PaletaSalaState, id: string, action: PaletaSalaAction, now: number): PaletaSalaState {
	const r = mod.act(s, by(id), action, ctx(now));
	assert.ok(r.ok, `recusada em ${now}: ${JSON.stringify(action)}`);
	return r.state;
}

const refused = (s: PaletaSalaState, id: string, action: PaletaSalaAction, now: number) =>
	assert.equal(mod.act(s, by(id), action, ctx(now)).ok, false, `${id} em ${now}: ${JSON.stringify(action)}`);

/** Todos travam a rodada em `now`, cada um com a sua cor. */
function lockAll(s: PaletaSalaState, round: number, now: number, guesses: Record<string, Hsv> = {}): PaletaSalaState {
	return ['a', 'b', 'c'].reduce((state, id) => act(state, id, lock(guesses[id] ?? RED, round), now), s);
}

/** Início da rodada seguinte no Clássico + meio do pintar: 8s de resultado, 4s de contagem, 5s de memorização. */
const nextPaint = (closedAt: number) => closedAt + 8000 + 9000 + 1000;

function playAll(): PaletaSalaState {
	let s = start();
	let now = 12000;
	for (let round = 0; round < 3; round++) {
		s = lockAll(s, round, now, { a: RED, b: BLUE, c: { h: 120, s: 0.5, v: 0.5 } });
		now = nextPaint(now);
	}
	return s;
}

test('paleta é jogo de sala, de 2 a 12 pessoas', () => {
	assert.equal(isRoomGameId('paleta'), true);
	assert.equal(mod.id, 'paleta');
	assert.equal(mod.minPlayers, 2);
	assert.equal(mod.maxPlayers, 12);
});

test('settings padrão: Clássico, 5 rodadas, memorizar 5s e pintar 10s, e passam na validação', () => {
	const settings = mod.defaultSettings();
	assert.deepEqual(settings, { mode: 'classico', rounds: 5, showMs: 5000, adjustMs: 10000 });
	assert.deepEqual(mod.parseSettings(settings), settings);
});

test('parseSettings aceita as pontas das faixas', () => {
	for (const ok of [
		{ ...CLASSIC, rounds: 10 },
		{ ...CLASSIC, showMs: 1000, adjustMs: 3000 },
		{ ...CLASSIC, showMs: 10000, adjustMs: 30000 },
		{ ...CLASSIC, mode: 'brasileirao' }
	]) {
		assert.deepEqual(mod.parseSettings(ok), ok);
	}
});

test('parseSettings recusa o que está fora das faixas ou do formato', () => {
	for (const bad of [
		{ ...CLASSIC, rounds: 2 },
		{ ...CLASSIC, rounds: 11 },
		{ ...CLASSIC, rounds: 3.5 },
		{ ...CLASSIC, rounds: '3' },
		// O modo só tem 3 figuras.
		{ ...CLASSIC, mode: 'brasileirao', rounds: 4 },
		{ ...CLASSIC, showMs: 500 },
		{ ...CLASSIC, showMs: 0 },
		{ ...CLASSIC, showMs: 1500 },
		{ ...CLASSIC, showMs: 11000 },
		{ ...CLASSIC, adjustMs: 2000 },
		{ ...CLASSIC, adjustMs: 31000 },
		{ ...CLASSIC, mode: 'xadrez' },
		{ ...CLASSIC, mode: 'toString' },
		{ ...CLASSIC, extra: 1 },
		{ mode: 'classico', rounds: 3 },
		[],
		null,
		undefined,
		'classico'
	]) {
		assert.equal(mod.parseSettings(bad), null, JSON.stringify(bad));
	}
});

test('parseAction aceita lock e close e descarta campos a mais', () => {
	assert.deepEqual(mod.parseAction({ ...lock(), extra: 1 }), lock());
	assert.deepEqual(mod.parseAction({ ...close(2), extra: 1 }), close(2));
});

test('parseAction recusa formato errado', () => {
	for (const bad of [
		{ type: 'lock', round: 0.5, guess: RED },
		{ type: 'lock', guess: RED },
		{ type: 'lock', round: 0 },
		{ type: 'lock', round: 0, guess: null },
		{ type: 'lock', round: 0, guess: { h: 1, s: 1 } },
		{ type: 'lock', round: 0, guess: { h: '1', s: 1, v: 1 } },
		{ type: 'close', round: '0' },
		{ type: 'reveal', round: 0 },
		null,
		'lock'
	]) {
		assert.equal(mod.parseAction(bad), null, JSON.stringify(bad));
	}
});

test('start no Clássico: uma rodada por vez no plano, sem figura, estado em JSON puro', () => {
	const s = start();
	assert.equal(s.plan.length, 3);
	for (const round of s.plan) {
		assert.equal(round.item, null);
		assert.equal(round.label, null);
	}
	assert.equal(s.startedAt, 1000);
	assert.deepEqual(
		s.players,
		PLAYERS.map((p) => ({ ...p, left: false }))
	);
	assert.deepEqual(JSON.parse(JSON.stringify(s)), s);
});

test('start em modo de figura: item e nome em cada rodada, sem memorização', () => {
	const s = start({ ...CLASSIC, mode: 'marcas' });
	assert.equal(s.showMs, 0);
	assert.deepEqual(s.plan.map((r) => r.label).sort(), ['Dois', 'Três', 'Um']);
	for (const round of s.plan) {
		const figura = FIGURAS.marcas.find((f) => f.name === round.label);
		assert.ok(figura);
		assert.deepEqual(round.item, { collection: 'marcas', id: figura.id });
		assert.deepEqual(round.target, hexToRgb8(figura.target));
	}
	assert.deepEqual(JSON.parse(JSON.stringify(s)), s);
	// Contagem até 5000 e já pinta: prazo em 15000.
	refused(s, 'a', lock(), 3999);
	act(s, 'a', lock(), 4000);
	refused(s, 'a', close(), 16499);
	act(s, 'a', close(), 16500);
});

test('start em Bandeiras: um país por rodada, e a visão aberta não entrega a cor', () => {
	const settings = mod.parseSettings({ ...CLASSIC, mode: 'bandeiras' });
	assert.deepEqual(settings, { ...CLASSIC, mode: 'bandeiras' });
	assert.equal(mod.parseSettings({ ...CLASSIC, mode: 'bandeiras', rounds: 4 }), null);
	const s = start({ ...CLASSIC, mode: 'bandeiras' });
	assert.deepEqual(s.plan.map((r) => r.label).sort(), ['Leste', 'Norte', 'Sul']);
	const open = mod.view(s, by('a')).open;
	assert.equal(open?.target, null);
	assert.equal(open?.label, s.plan[0]?.label);
});

test('lock vale a partir de 1s antes do pintar e guarda a cor como a nota compara', () => {
	const s = start();
	refused(s, 'a', lock(), 8999);
	assert.deepEqual(act(s, 'a', lock(), 9000).open, { a: hsvToRgb8(RED) });
});

test('lock recusado: duas vezes, rodada errada, quem não joga, quem saiu, cor inválida', () => {
	const s = act(start(), 'a', lock(), 11000);
	refused(s, 'a', lock(BLUE), 12000);
	refused(s, 'b', lock(RED, 1), 12000);
	refused(s, 'b', lock(RED, -1), 12000);
	refused(s, 'z', lock(), 12000);
	refused(mod.leave(s, 'b'), 'b', lock(), 12000);
	for (const guess of [
		{ h: 360, s: 1, v: 1 },
		{ h: -1, s: 1, v: 1 },
		{ h: 0, s: NaN, v: 1 },
		{ h: 0, s: 1.01, v: 1 },
		{ h: 0, s: 1, v: -0.1 },
		{ h: Infinity, s: 1, v: 1 }
	]) {
		refused(s, 'b', lock(guess), 12000);
	}
});

test('todos travaram: a rodada fecha na hora e a próxima começa 8s depois', () => {
	const s = lockAll(start(), 0, 12000);
	assert.equal(s.closed.length, 1);
	assert.equal(s.closed[0]?.closedAt, 12000);
	assert.deepEqual(s.open, {});
	const view = mod.view(s, by('a'));
	assert.equal(view.open?.index, 1);
	assert.equal(view.open?.startsAt, 20000);
	// Ação atrasada da rodada que fechou não conta na nova.
	refused(s, 'a', lock(RED, 0), 12100);
	refused(s, 'a', close(0), 12100);
});

test('close só depois do prazo com folga; quem não travou fica com a posição inicial das barras', () => {
	let s = act(start(), 'a', lock(), 12000);
	s = act(s, 'b', lock(BLUE), 13000);
	refused(s, 'a', close(), 21499);
	const closed = act(s, 'a', close(), 21500).closed[0];
	const plan = s.plan[0];
	assert.ok(closed && plan);
	assert.equal(closed.closedAt, 21500);
	assert.deepEqual(closed.guesses, { a: hsvToRgb8(RED), b: hsvToRgb8(BLUE), c: hsvToRgb8(plan.start) });
	assert.equal(closed.scores.c, scoreColors(plan.target, hsvToRgb8(plan.start)));
});

test('close recusado de quem não joga ou já saiu', () => {
	const s = start();
	refused(s, 'z', close(), 30000);
	refused(mod.leave(s, 'b'), 'b', close(), 30000);
});

test('lock automático que chega depois do prazo conta enquanto a rodada está aberta', () => {
	const s = act(start(), 'b', lock(BLUE), 20500);
	assert.deepEqual(s.open, { b: hsvToRgb8(BLUE) });
});

test('alguém sai com os outros já travados: a rodada espera um close, que vale antes do prazo', () => {
	let s = act(start(), 'a', lock(), 12000);
	s = act(s, 'b', lock(BLUE), 12000);
	s = mod.leave(s, 'c');
	assert.equal(s.closed.length, 0);
	s = act(s, 'a', close(), 13000);
	assert.equal(s.closed[0]?.closedAt, 13000);
	assert.deepEqual(Object.keys(s.closed[0]?.scores ?? {}), ['a', 'b']);
	assert.deepEqual(Object.keys(s.closed[0]?.guesses ?? {}), ['a', 'b']);
});

test('quem travou e saiu antes do fechamento fica fora do resultado', () => {
	let s = act(start(), 'c', lock(), 12000);
	s = mod.leave(s, 'c');
	s = act(s, 'a', lock(), 12500);
	s = act(s, 'b', lock(), 13000);
	assert.equal(s.closed[0]?.closedAt, 13000);
	assert.deepEqual(Object.keys(s.closed[0]?.guesses ?? {}), ['a', 'b']);
});

test('posições com empate: 1, 1, 3, do mais perto ao mais longe', () => {
	const s = start();
	const target = s.plan[0]?.target;
	assert.ok(target);
	const exact = rgb8ToHsv(target);
	const far: Hsv = { h: (exact.h + 180) % 360, s: 1, v: 1 };
	const view = mod.view(lockAll(s, 0, 12000, { a: far, b: exact, c: exact }), by('a'));
	assert.deepEqual(
		view.closed[0]?.results.map((r) => [r.id, r.position]),
		[
			['b', 1],
			['c', 1],
			['a', 3]
		]
	);
});

test('finish no meio da rodada: descarta a aberta e mostra os totais', () => {
	let s = lockAll(start(), 0, 12000);
	s = act(s, 'a', lock(RED, 1), 30000);
	assert.equal(mod.isOver(s), false);
	s = mod.finish(s);
	assert.equal(mod.isOver(s), true);
	const view = mod.view(s, by('a'));
	assert.equal(view.open, null);
	assert.equal(view.closed.length, 1);
	assert.equal(view.totals?.length, 3);
	assert.equal(view.finished, true);
	refused(s, 'b', lock(RED, 1), 31000);
	refused(s, 'b', close(1), 60000);
});

test('acaba ao fechar a última rodada, com a soma das notas de cada um', () => {
	const s = playAll();
	assert.equal(mod.isOver(s), true);
	const view = mod.view(s, by('b'));
	assert.equal(view.open, null);
	assert.equal(view.finished, false);
	const sum = (guess: Rgb8) => s.plan.reduce((total, r) => total + scoreColors(r.target, guess), 0);
	assert.deepEqual(view.totals, [
		{ id: 'a', score: sum(hsvToRgb8(RED)) },
		{ id: 'b', score: sum(hsvToRgb8(BLUE)) },
		{ id: 'c', score: sum(hsvToRgb8({ h: 120, s: 0.5, v: 0.5 })) }
	]);
	refused(s, 'a', lock(RED, 3), 90000);
	refused(s, 'a', close(3), 90000);
});

test('quem saiu fica fora dos totais', () => {
	const s = mod.finish(mod.leave(lockAll(start(), 0, 12000), 'b'));
	assert.deepEqual(
		mod.view(s, by('a')).totals?.map((t) => t.id),
		['a', 'c']
	);
});

test('a visão da rodada aberta diz quem travou, sem mostrar palpite de ninguém', () => {
	let s = act(start(), 'b', lock(BLUE), 12000);
	s = act(s, 'a', lock(RED), 12500);
	for (const id of ['a', 'b', 'c']) {
		const view = mod.view(s, by(id));
		assert.equal(view.me, id);
		assert.deepEqual(view.open?.locked, ['a', 'b']);
		const json = JSON.stringify(view);
		assert.ok(!json.includes(JSON.stringify(hsvToRgb8(BLUE))), 'palpite de b na visão');
		assert.ok(!json.includes(JSON.stringify(hsvToRgb8(RED))), 'palpite de a na visão');
	}
});

test('cor-alvo da rodada aberta: só no Clássico; as próximas rodadas nunca aparecem', () => {
	const classic = start();
	assert.deepEqual(mod.view(classic, by('a')).open?.target, classic.plan[0]?.target);
	const figuras = start({ ...CLASSIC, mode: 'brasileirao' });
	const open = mod.view(figuras, by('a')).open;
	assert.equal(open?.target, null);
	assert.equal(open?.label, figuras.plan[0]?.label);
	assert.deepEqual(open?.item, figuras.plan[0]?.item);
	assert.deepEqual(open?.start, figuras.plan[0]?.start);
	for (const s of [classic, figuras]) {
		const json = JSON.stringify(mod.view(s, by('a')));
		for (const next of s.plan.slice(1)) {
			assert.ok(!json.includes(JSON.stringify(next.target)), 'cor de rodada futura na visão');
			if (next.label) assert.ok(!json.includes(next.label), 'nome de rodada futura na visão');
		}
	}
});

test('nenhuma nota na visão durante a partida', () => {
	const s = lockAll(start(), 0, 12000);
	const view = mod.view(s, by('a'));
	assert.equal(view.totals, null);
	assert.ok(!JSON.stringify(view).includes('score'));
});

test('no fim, a visão tem totais mas nenhuma nota por rodada', () => {
	const view = mod.view(playAll(), by('a'));
	assert.ok(!JSON.stringify(view.closed).includes('score'));
});

test('quem só olha recebe me null', () => {
	assert.equal(mod.view(start(), by('z')).me, null);
});

test('todos saem: a partida acaba', () => {
	const s = ['a', 'b', 'c'].reduce((state, id) => mod.leave(state, id), start());
	assert.equal(mod.isOver(s), true);
	assert.deepEqual(mod.view(s, by('z')).totals, []);
});

test('cada partida é independente: sem carry', () => {
	assert.equal(mod.parseCarry({ a: 1 }), null);
	assert.equal(mod.carry(playAll()), null);
});

test('as funções não mudam o estado que recebem', () => {
	const s = act(start(), 'a', lock(), 12000);
	const before = JSON.stringify(s);
	mod.act(s, by('b'), lock(BLUE), ctx(13000));
	mod.act(s, by('b'), close(), ctx(21500));
	mod.leave(s, 'a');
	mod.finish(s);
	mod.view(s, by('a'));
	assert.equal(JSON.stringify(s), before);
});
