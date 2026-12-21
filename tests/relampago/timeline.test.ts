import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CLOSE_GRACE_MS, RESULT_MS } from '#lib/games/relampago/rules.ts';
import { closeDuty, NOTHING_SENT, phaseAt, provaEdges, recordClose } from '#lib/games/relampago/timeline.ts';
import type { ProvaKind, RelampagoResult, RelampagoView } from '#lib/games/relampago/types.ts';

const player = (id: string, sent = false, lives = 3, left = false) => ({
	id,
	name: id,
	lives,
	eliminatedRound: lives === 0 ? 1 : null,
	left,
	sent
});
const last: RelampagoResult = { index: 1, kind: 'cego', entries: [], losers: [] };

function view(patch: Partial<RelampagoView> = {}, kind: ProvaKind = 'sinal'): RelampagoView {
	return {
		phase: 'playing',
		startedAt: 500,
		players: [player('a'), player('b')],
		me: 'a',
		prova: { index: 2, kind, openedAt: 1000, signalMs: 2000 },
		mine: null,
		last,
		...patch
	};
}

test('provaEdges: anúncio de 5s e prazo de cada prova', () => {
	const at = (kind: ProvaKind) => provaEdges({ kind, openedAt: 1000, signalMs: kind === 'sinal' ? 2000 : 0 });
	assert.deepEqual(at('sinal'), { openedAt: 1000, goAt: 6000, signalAt: 8000, deadline: 10000 });
	assert.deepEqual(at('cego'), { openedAt: 1000, goAt: 6000, signalAt: null, deadline: 26000 });
	assert.deepEqual(at('metralhadora'), { openedAt: 1000, goAt: 6000, signalAt: null, deadline: 11000 });
});

test('phaseAt: resultado anterior, anúncio, prova e esperando a galera', () => {
	assert.deepEqual(phaseAt(view(), 0), { phase: 'result', remainingMs: 1000, totalMs: RESULT_MS });
	assert.deepEqual(phaseAt(view(), 1000), { phase: 'announce', remainingMs: 5000, totalMs: 5000 });
	assert.deepEqual(phaseAt(view(), 7000), { phase: 'go', remainingMs: 3000, totalMs: 4000 });
	assert.deepEqual(phaseAt(view(), 10000), { phase: 'closing', remainingMs: 0, totalMs: null });
});

test('phaseAt: primeira prova sem resultado anterior começa no anúncio; fim é fim', () => {
	assert.equal(phaseAt(view({ last: null }), 0).phase, 'announce');
	assert.equal(phaseAt(view({ phase: 'end', prova: null }), 0).phase, 'end');
});

const DUE = 10000 + CLOSE_GRACE_MS + 300;

test('closeDuty: só depois do prazo com folga e margem', () => {
	assert.equal(closeDuty(view(), DUE - 1, NOTHING_SENT), false);
	assert.equal(closeDuty(view(), DUE, NOTHING_SENT), true);
});

test('closeDuty: eliminado, quem saiu e espectador não mandam', () => {
	assert.equal(closeDuty(view({ players: [player('a', false, 0), player('b')] }), DUE, NOTHING_SENT), false);
	assert.equal(closeDuty(view({ players: [player('a', false, 3, true), player('b')] }), DUE, NOTHING_SENT), false);
	assert.equal(closeDuty(view({ me: null }), DUE, NOTHING_SENT), false);
});

test('closeDuty: todos os vivos mandaram (alguém saiu), fecha antes do prazo', () => {
	const players = [player('a', true), player('b', false, 3, true)];
	assert.equal(closeDuty(view({ players }), 7000, NOTHING_SENT), true);
	assert.equal(closeDuty(view({ players }), 500, NOTHING_SENT), false, 'antes de a prova abrir');
});

test('closeDuty: não repete antes de 2s, e o registro é da prova', () => {
	const sent = recordClose(view(), DUE);
	assert.equal(closeDuty(view(), DUE + 1999, sent), false);
	assert.equal(closeDuty(view(), DUE + 2000, sent), true);
	const next = view({ prova: { index: 3, kind: 'sinal', openedAt: 1000, signalMs: 2000 } });
	assert.equal(closeDuty(next, DUE, sent), true);
});
