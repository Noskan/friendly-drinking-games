import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRelampagoModule } from '#lib/games/relampago/module.ts';
import { CLOSE_GRACE_MS, RESULT_MS, STARTING_LIVES } from '#lib/games/relampago/rules.ts';
import { provaEdges } from '#lib/games/relampago/timeline.ts';
import type { ProvaKind, RelampagoAction, RelampagoState } from '#lib/games/relampago/types.ts';
import type { Viewer } from '#lib/sala/module.ts';
import { createSeededRng } from '#lib/utils/seeded.ts';

const T0 = 1000;
const mod = createRelampagoModule();
const ctx = (now: number) => ({ rng: createSeededRng(11), now });
const guest = (id: string): Viewer => ({ id, isHost: false });

function start(ids: string[]): RelampagoState {
	return mod.start(
		ids.map((id) => ({ id, name: id.toUpperCase() })),
		{},
		{ ...ctx(T0), carry: undefined }
	);
}

const edges = (s: RelampagoState) => provaEdges(s.prova!);
/** Um instante no meio da prova aberta. */
const during = (s: RelampagoState) => edges(s).goAt + 500;

/** Resultado bom e ruim de cada prova. */
const GOOD: Record<ProvaKind, number> = { sinal: 200, cego: 10000, metralhadora: 50 };
const BAD: Record<ProvaKind, number> = { sinal: 900, cego: 15000, metralhadora: 10 };
const good = (s: RelampagoState) => GOOD[s.prova!.kind];
const bad = (s: RelampagoState) => BAD[s.prova!.kind];

const run = (s: RelampagoState, id: string, action: Omit<RelampagoAction, 'prova'>, now = during(s)) =>
	mod.act(s, guest(id), { ...action, prova: s.prova!.index } as RelampagoAction, ctx(now));

function act(s: RelampagoState, id: string, action: Omit<RelampagoAction, 'prova'>, now = during(s)) {
	const r = run(s, id, action, now);
	assert.ok(r.ok, `ação recusada: ${JSON.stringify(action)} (${r.ok ? '' : r.reason})`);
	return r.state;
}
const refused = (s: RelampagoState, id: string, action: Omit<RelampagoAction, 'prova'>, now = during(s)) =>
	assert.equal(run(s, id, action, now).ok, false, JSON.stringify(action));

const result = (value: number | null) => ({ type: 'result' as const, value });
const lives = (s: RelampagoState) => Object.fromEntries(s.players.map((p) => [p.id, p.lives]));

test('começo: 3 copinhos e a prova 1 abrindo agora', () => {
	const s = start(['a', 'b', 'c']);
	assert.equal(s.phase, 'playing');
	assert.deepEqual(lives(s), { a: STARTING_LIVES, b: STARTING_LIVES, c: STARTING_LIVES });
	assert.deepEqual([s.prova!.index, s.prova!.openedAt, s.last], [1, T0, null]);
	if (s.prova!.kind === 'sinal') assert.ok(s.prova!.signalMs >= 1500 && s.prova!.signalMs <= 5000);
	else assert.equal(s.prova!.signalMs, 0);
});

test('resultado: recusado fora da hora, de outra prova, repetido ou inválido', () => {
	let s = start(['a', 'b', 'c']);
	refused(s, 'a', result(good(s)), T0 - 1);
	refused(s, 'a', result(good(s)), edges(s).deadline + CLOSE_GRACE_MS + 1);
	refused(s, 'a', result(99999));
	refused(s, 'x', result(good(s)));
	assert.equal(mod.act(s, guest('a'), { type: 'result', prova: 2, value: good(s) }, ctx(during(s))).ok, false);
	s = act(s, 'a', result(good(s)));
	refused(s, 'a', result(good(s)));
});

test('o último vivo a mandar fecha: o pior perde um copinho e a próxima prova vem 7s depois', () => {
	let s = start(['a', 'b', 'c']);
	const kind = s.prova!.kind;
	const now = during(s);
	s = act(s, 'a', result(good(s)), now);
	s = act(s, 'b', result(bad(s)), now);
	assert.equal(s.prova!.index, 1, 'ainda falta o c');
	s = act(s, 'c', result(good(s)), now);
	assert.deepEqual(lives(s), { a: 3, b: 2, c: 3 });
	assert.deepEqual([s.last!.index, s.last!.kind, s.last!.losers], [1, kind, ['b']]);
	assert.deepEqual(
		s.last!.entries.map((e) => [e.id, e.lost]),
		[
			['a', false],
			['c', false],
			['b', true]
		]
	);
	assert.deepEqual([s.prova!.index, s.prova!.openedAt], [2, now + RESULT_MS]);
	assert.notEqual(s.prova!.kind, kind);
	assert.deepEqual(s.prova!.results, {});
});

test('fechar: só depois do prazo com folga; quem não mandou perde', () => {
	let s = start(['a', 'b', 'c']);
	s = act(s, 'a', result(good(s)));
	s = act(s, 'b', result(good(s)));
	const due = edges(s).deadline + CLOSE_GRACE_MS;
	refused(s, 'a', { type: 'close' }, due - 1);
	s = act(s, 'a', { type: 'close' }, due);
	assert.deepEqual(s.last!.losers, ['c']);
	assert.deepEqual(
		s.last!.entries.map((e) => [e.id, e.sent]),
		[
			['a', true],
			['b', true],
			['c', false]
		]
	);
	assert.equal(lives(s).c, 2);
});

test('zerou: sai na prova em que perdeu; sobrando 1, a partida acaba', () => {
	let s = start(['a', 'b']);
	for (let i = 0; i < STARTING_LIVES; i++) {
		s = act(s, 'a', result(good(s)));
		s = act(s, 'b', result(bad(s)));
	}
	assert.equal(s.phase, 'end');
	assert.equal(s.prova, null);
	assert.deepEqual(lives(s), { a: 3, b: 0 });
	assert.equal(s.players.find((p) => p.id === 'b')!.eliminatedRound, 3);
	assert.equal(s.last!.index, 3);
	assert.equal(mod.isOver(s), true);
});

test('eliminado não manda resultado e não conta para fechar', () => {
	let s = start(['a', 'b', 'c']);
	for (let i = 0; i < STARTING_LIVES; i++) {
		s = act(s, 'a', result(good(s)));
		s = act(s, 'b', result(good(s)));
		s = act(s, 'c', result(bad(s)));
	}
	assert.equal(lives(s).c, 0);
	refused(s, 'c', result(good(s)));
	s = act(s, 'a', result(good(s)));
	s = act(s, 'b', result(bad(s)));
	assert.equal(s.prova!.index, 5, 'fechou com os dois vivos');
});

test('visão: na prova aberta, só quem mandou e o meu', () => {
	let s = start(['a', 'b']);
	s = act(s, 'a', result(good(s) + 3));
	const theirs = mod.view(s, guest('b'));
	assert.deepEqual(theirs.mine, null);
	assert.deepEqual(
		theirs.players.map((p) => p.sent),
		[true, false]
	);
	assert.equal(JSON.stringify(theirs).includes(String(good(s) + 3)), false);
	assert.equal('results' in theirs.prova!, false);
	assert.deepEqual(mod.view(s, guest('a')).mine, { value: good(s) + 3 });
	assert.equal(mod.view(s, guest('z')).me, null);
});

test('sair: zera os copinhos, tira o resultado da prova aberta e encerra com 1 vivo', () => {
	let s = start(['a', 'b', 'c']);
	s = act(s, 'c', result(good(s)));
	s = mod.leave(s, 'c');
	const c = s.players.find((p) => p.id === 'c')!;
	assert.deepEqual([c.lives, c.left, c.eliminatedRound], [0, true, 1]);
	assert.deepEqual(s.prova!.results, {});
	s = mod.leave(s, 'b');
	assert.equal(s.phase, 'end');
});

test('encerrar: fim sem prova aberta', () => {
	const s = mod.finish(start(['a', 'b']));
	assert.deepEqual([s.phase, s.prova], ['end', null]);
});

test('parseAction e parseSettings', () => {
	assert.deepEqual(mod.parseAction({ type: 'result', prova: 2, value: null }), {
		type: 'result',
		prova: 2,
		value: null
	});
	assert.deepEqual(mod.parseAction({ type: 'close', prova: 2 }), { type: 'close', prova: 2 });
	assert.equal(mod.parseAction({ type: 'result', prova: 2, value: '300' }), null);
	assert.equal(mod.parseAction({ type: 'result', prova: 2 }), null);
	assert.equal(mod.parseAction({ type: 'result', prova: 1.5, value: 3 }), null);
	assert.deepEqual(mod.parseSettings(undefined), {});
	assert.equal(mod.parseSettings({ lives: 5 }), null);
	assert.equal(mod.parseCarry({}), null);
});
