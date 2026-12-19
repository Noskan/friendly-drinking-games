import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
	canPassRound,
	CLOSE_GRACE_MS,
	HOST_AWAY_MS,
	phaseSequence,
	roundSchedule,
	NOTHING_SENT,
	recordSent,
	salaDuty,
	salaPhaseAt,
	type SalaSent
} from '#lib/games/paleta/timeline.ts';
import type { PaletaSalaClosedView, PaletaSalaView } from '#lib/games/paleta/types.ts';

const START = { h: 10, s: 0.5, v: 0.5 };

/** Clássico, memorizar 5s, pintar 10s, partida às 1000, rodada 0 aberta. Prazo da rodada 0: 20000. */
function view(patch: Partial<PaletaSalaView> = {}): PaletaSalaView {
	return {
		mode: 'classico',
		rounds: 3,
		showMs: 5000,
		adjustMs: 10000,
		resultMs: 8000,
		manual: false,
		startedAt: 1000,
		players: [
			{ id: 'a', name: 'Ana', left: false },
			{ id: 'b', name: 'Beto', left: false }
		],
		me: 'a',
		open: { index: 0, startsAt: 1000, item: null, label: null, start: START, target: [1, 2, 3], locked: [] },
		closed: [],
		totals: null,
		finished: false,
		...patch
	};
}

/** Rodada fechada: o resultado dura 8s, ou espera alguém passar (`nextAt` null). */
function closedRound(index: number, closedAt: number, nextAt: number | null = closedAt + 8000): PaletaSalaClosedView {
	return { index, closedAt, nextAt, target: [1, 2, 3], item: null, label: null, results: [] };
}

test('roundSchedule: bordas da rodada, com e sem memorização', () => {
	assert.deepEqual(roundSchedule(1000, 5000, 10000), { startsAt: 1000, showAt: 5000, adjustAt: 10000, deadline: 20000 });
	assert.deepEqual(roundSchedule(1000, 0, 10000), { startsAt: 1000, showAt: 5000, adjustAt: 5000, deadline: 15000 });
});

test('phaseSequence (sozinho): memorização só com showMs > 0; ajuste e resultado esperam o jogador', () => {
	assert.deepEqual(phaseSequence({ countMs: 4000, showMs: 5000 }), [
		{ phase: 'count', ms: 4000 },
		{ phase: 'show', ms: 5000 },
		{ phase: 'adjust', ms: null },
		{ phase: 'result', ms: null }
	]);
	assert.deepEqual(
		phaseSequence({ countMs: 4000, showMs: 0 }).map((p) => p.phase),
		['count', 'adjust', 'result']
	);
});

test('salaPhaseAt: contagem, memorização, pintar e revelando nas bordas', () => {
	const v = view();
	assert.deepEqual(salaPhaseAt(v, 999), { phase: 'count', round: 0, remainingMs: 4000, totalMs: 4000 });
	assert.deepEqual(salaPhaseAt(v, 1000), { phase: 'count', round: 0, remainingMs: 4000, totalMs: 4000 });
	assert.equal(salaPhaseAt(v, 4999).phase, 'count');
	assert.deepEqual(salaPhaseAt(v, 5000), { phase: 'show', round: 0, remainingMs: 5000, totalMs: 5000 });
	assert.deepEqual(salaPhaseAt(v, 10000), { phase: 'adjust', round: 0, remainingMs: 10000, totalMs: 10000 });
	assert.deepEqual(salaPhaseAt(v, 20000), { phase: 'revealing', round: 0, remainingMs: 0, totalMs: null });
});

test('salaPhaseAt: sem memorização, pinta logo depois da contagem', () => {
	assert.equal(salaPhaseAt(view({ showMs: 0 }), 5000).phase, 'adjust');
});

test('salaPhaseAt: resultado da rodada fechada antes da rodada seguinte', () => {
	const v = view({
		closed: [closedRound(0, 15000)],
		open: { index: 1, startsAt: 23000, item: null, label: null, start: START, target: null, locked: [] }
	});
	assert.deepEqual(salaPhaseAt(v, 15000), { phase: 'result', round: 0, remainingMs: 8000, totalMs: 8000 });
	assert.equal(salaPhaseAt(v, 22999).phase, 'result');
	assert.deepEqual(salaPhaseAt(v, 23000), { phase: 'count', round: 1, remainingMs: 4000, totalMs: 4000 });
});

test('salaPhaseAt: partida acabada mostra o último resultado e depois o placar', () => {
	const v = view({ open: null, closed: [closedRound(0, 15000)] });
	assert.equal(salaPhaseAt(v, 20000).phase, 'result');
	assert.deepEqual(salaPhaseAt(v, 23000), { phase: 'summary', round: 1, remainingMs: 0, totalMs: null });
});

test('salaPhaseAt: o resultado dura o tempo de revisão escolhido', () => {
	const v = view({ resultMs: 20000, open: null, closed: [closedRound(0, 15000, 35000)] });
	assert.deepEqual(salaPhaseAt(v, 15000), { phase: 'result', round: 0, remainingMs: 20000, totalMs: 20000 });
	assert.equal(salaPhaseAt(v, 34999).phase, 'result');
	assert.equal(salaPhaseAt(v, 35000).phase, 'summary');
});

test('salaPhaseAt: na mão, o resultado espera sem tempo até alguém passar', () => {
	const waiting = view({ manual: true, open: null, closed: [closedRound(0, 15000, null)] });
	const point = { phase: 'result', round: 0, remainingMs: 0, totalMs: null };
	assert.deepEqual(salaPhaseAt(waiting, 15000), point);
	assert.deepEqual(salaPhaseAt(waiting, 15000 + 3_600_000), point);
	const passed = view({
		manual: true,
		closed: [closedRound(0, 15000, 60000)],
		open: { index: 1, startsAt: 60000, item: null, label: null, start: START, target: null, locked: [] }
	});
	assert.deepEqual(salaPhaseAt(passed, 60000), { phase: 'count', round: 1, remainingMs: 4000, totalMs: 4000 });
});

test('salaPhaseAt: encerrada na mão durante o resultado, vai direto para o placar', () => {
	const v = view({ manual: true, open: null, closed: [closedRound(0, 15000, null)], totals: [], finished: true });
	assert.equal(salaPhaseAt(v, 15100).phase, 'summary');
});

test('canPassRound: o anfitrião quando quiser; outro só 30s depois e com o anfitrião fora', () => {
	const v = view({ manual: true, open: null, closed: [closedRound(0, 15000, null)] });
	const host = { isHost: true, hostConnected: true };
	const other = { isHost: false, hostConnected: true };
	const orphan = { isHost: false, hostConnected: false };
	assert.equal(canPassRound(v, 15000, host), true);
	assert.equal(canPassRound(v, 999000, other), false);
	// A margem evita tocar antes de o servidor aceitar.
	assert.equal(canPassRound(v, 15000 + HOST_AWAY_MS + 299, orphan), false);
	assert.equal(canPassRound(v, 15000 + HOST_AWAY_MS + 300, orphan), true);
	assert.equal(canPassRound({ ...v, me: null }, 999000, orphan), false);
});

test('canPassRound: com o tempo, sem resultado ou já passada, ninguém passa', () => {
	const host = { isHost: true, hostConnected: true };
	assert.equal(canPassRound(view(), 15000, host), false);
	assert.equal(canPassRound(view({ closed: [closedRound(0, 15000)] }), 15000, host), false);
	assert.equal(canPassRound(view({ manual: true, closed: [closedRound(0, 15000, 16000)] }), 15500, host), false);
});

test('salaDuty: nada a mandar enquanto o resultado espera na mão', () => {
	const v = view({ manual: true, open: null, closed: [closedRound(0, 15000, null)] });
	assert.equal(salaDuty(v, 999000, NOTHING_SENT), null);
});

test('salaDuty: palpite automático no prazo, uma vez por rodada', () => {
	const v = view();
	assert.equal(salaDuty(v, 19999, NOTHING_SENT), null);
	assert.deepEqual(salaDuty(v, 20000, NOTHING_SENT), { type: 'lock', round: 0 });
	const sentLock: SalaSent = { ...NOTHING_SENT, match: v.startedAt, lockRound: 0 };
	assert.equal(salaDuty(v, 20000, sentLock), null);
});

test('salaDuty: close depois do prazo + folga, repetido no máximo a cada 2s', () => {
	const v = view();
	const sentLock: SalaSent = { ...NOTHING_SENT, match: v.startedAt, lockRound: 0 };
	const due = 20000 + CLOSE_GRACE_MS + 300;
	assert.equal(salaDuty(v, due - 1, sentLock), null);
	assert.deepEqual(salaDuty(v, due, sentLock), { type: 'close', round: 0 });
	const sentClose: SalaSent = { match: v.startedAt, lockRound: 0, closeRound: 0, closeAt: due };
	assert.equal(salaDuty(v, due + 1999, sentClose), null);
	assert.deepEqual(salaDuty(v, due + 2000, sentClose), { type: 'close', round: 0 });
});

test('salaDuty: todos os que restam travaram (alguém saiu) → close na hora', () => {
	const v = view({
		players: [
			{ id: 'a', name: 'Ana', left: false },
			{ id: 'b', name: 'Beto', left: false },
			{ id: 'c', name: 'Caio', left: true }
		],
		open: { index: 0, startsAt: 1000, item: null, label: null, start: START, target: null, locked: ['a', 'b'] }
	});
	assert.deepEqual(salaDuty(v, 12000, NOTHING_SENT), { type: 'close', round: 0 });
});

test('salaDuty: travado e esperando os outros antes do prazo → nada', () => {
	const v = view({ open: { index: 0, startsAt: 1000, item: null, label: null, start: START, target: null, locked: ['a'] } });
	assert.equal(salaDuty(v, 12000, NOTHING_SENT), null);
	// No prazo, quem já travou não manda palpite de novo.
	assert.equal(salaDuty(v, 20000, NOTHING_SENT), null);
});

test('salaDuty: quem não joga (saiu, entrou depois, partida acabada) não manda nada', () => {
	const left = view({
		players: [
			{ id: 'a', name: 'Ana', left: true },
			{ id: 'b', name: 'Beto', left: false }
		]
	});
	assert.equal(salaDuty(left, 25000, NOTHING_SENT), null);
	assert.equal(salaDuty(view({ me: null }), 25000, NOTHING_SENT), null);
	assert.equal(salaDuty(view({ me: 'z' }), 25000, NOTHING_SENT), null);
	assert.equal(salaDuty(view({ open: null }), 25000, NOTHING_SENT), null);
});

test('recordSent: marca o que saiu na partida e na rodada, sem perder o resto', () => {
	const v = view();
	const afterLock = recordSent(v, 20000, NOTHING_SENT, { type: 'lock', round: 0 });
	assert.deepEqual(afterLock, { match: v.startedAt, lockRound: 0, closeRound: -1, closeAt: -Infinity });
	assert.equal(salaDuty(v, 20000, afterLock), null);
	const afterClose = recordSent(v, 21800, afterLock, { type: 'close', round: 0 });
	assert.deepEqual(afterClose, { match: v.startedAt, lockRound: 0, closeRound: 0, closeAt: 21800 });
});

test('partida nova na mesma sala: o que saiu na anterior não conta', () => {
	const old: SalaSent = { match: 500, lockRound: 0, closeRound: 0, closeAt: 19999 };
	const v = view();
	assert.deepEqual(salaDuty(v, 20000, old), { type: 'lock', round: 0 });
	assert.deepEqual(recordSent(v, 20000, old, { type: 'lock', round: 0 }), {
		match: v.startedAt,
		lockRound: 0,
		closeRound: -1,
		closeAt: -Infinity
	});
});
