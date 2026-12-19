import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createSintoniaModule } from '#lib/games/sintonia/module.ts';
import type { SintoniaAction, SintoniaData, SintoniaState } from '#lib/games/sintonia/types.ts';
import type { Viewer } from '#lib/sala/module.ts';
import { createSeededRng } from '#lib/utils/seeded.ts';

const data: SintoniaData = {
	categories: [
		{ id: 'c1', name: 'Cat 1', color: 'yellow' },
		{ id: 'c2', name: 'Cat 2', color: 'pink' }
	],
	spectra: [
		{ id: 's1', category: 'c1', left: 'Frio', right: 'Quente' },
		{ id: 's2', category: 'c2', left: 'Vilão', right: 'Herói' },
		{ id: 's3', category: 'c1', left: 'Barato', right: 'Caro' },
		{ id: 's4', category: 'c2', left: 'Calmo', right: 'Caótico' }
	]
};

const mod = createSintoniaModule(data);
const ctx = (seed = 7) => ({ rng: createSeededRng(seed), now: 0 });
const host = (id: string): Viewer => ({ id, isHost: true });
const guest = (id: string): Viewer => ({ id, isHost: false });

function start(ids: string[], laps = 1, seed = 7): SintoniaState {
	return mod.start(
		ids.map((id) => ({ id, name: id.toUpperCase() })),
		{ laps },
		{ ...ctx(seed), carry: undefined }
	);
}

type Move =
	| { type: 'guess'; value: number }
	| { type: 'skip' }
	| { type: 'reveal' }
	| { type: 'next' };

const onTurn = (s: SintoniaState, move: Move): SintoniaAction => ({ ...move, turn: s.turn });

function act(s: SintoniaState, by: Viewer, move: Move, seed = 7): SintoniaState {
	const r = mod.act(s, by, onTurn(s, move), ctx(seed));
	assert.ok(r.ok, `ação recusada: ${JSON.stringify(move)} (${r.ok ? '' : r.reason})`);
	return r.state;
}

const refused = (s: SintoniaState, by: Viewer, move: Move) =>
	assert.equal(mod.act(s, by, onTurn(s, move), ctx()).ok, false, JSON.stringify(move));

const guessersOf = (s: SintoniaState) => s.players.filter((p) => !p.left && p.id !== s.guideId).map((p) => p.id);

test('start: agenda 1 rodada por pessoa em cada volta e sorteia espectro e alvo', () => {
	const s = start(['a', 'b', 'c'], 2);
	assert.equal(s.phase, 'guessing');
	assert.equal(s.round, 1);
	assert.equal(s.totalRounds, 6);
	assert.equal(s.queue.length, 5);
	// Cada jogador aparece 1 vez nos 3 primeiros e na mesma ordem nos 3 seguintes.
	const allGuides = [s.guideId, ...s.queue];
	assert.deepEqual([...allGuides.slice(0, 3)].sort(), ['a', 'b', 'c']);
	assert.deepEqual(allGuides.slice(0, 3), allGuides.slice(3, 6));
	assert.ok(data.spectra.some((sp) => sp.id === s.spectrumId));
	assert.equal(s.used.length, 1);
	assert.equal(s.result, null);
});

test('view em guessing: só a guia vê o alvo; chutadores nunca recebem alvo nem chutes alheios', () => {
	let s = start(['a', 'b', 'c']);
	// Fixa um alvo único (77) para testar vazamento no JSON inteiro.
	s = { ...s, target: 77 };
	const [g1, g2] = guessersOf(s) as [string, string];
	s = act(s, guest(g1), { type: 'guess', value: 63 });

	const guideView = mod.view(s, guest(s.guideId));
	assert.equal(guideView.isGuide, true);
	assert.equal(guideView.target, 77);
	assert.equal(guideView.myGuess, null);
	assert.equal(guideView.canSkip, false); // g1 já chutou
	assert.equal(guideView.result, null);

	const g2View = mod.view(s, guest(g2));
	const g2Json = JSON.stringify(g2View);
	assert.equal(g2View.isGuide, false);
	assert.equal(g2View.target, null);
	assert.equal(g2View.myGuess, null);
	assert.equal(g2View.result, null);
	assert.ok(!g2Json.includes('77'), 'alvo vazou para quem chuta');
	assert.ok(!g2Json.includes('63'), 'chute de outro jogador vazou');

	const g1View = mod.view(s, guest(g1));
	assert.equal(g1View.myGuess, 63);
	assert.equal(g1View.target, null);

	const spectator = mod.view(s, guest('z'));
	assert.equal(spectator.isPlayer, false);
	assert.equal(spectator.isGuide, false);
	assert.equal(spectator.target, null);
});

test('guess: guia não chuta, cada chutador só chuta uma vez, último chute revela e soma pontos', () => {
	let s = { ...start(['a', 'b', 'c']), target: 50 };
	const [g1, g2] = guessersOf(s) as [string, string];

	refused(s, guest(s.guideId), { type: 'guess', value: 50 });
	refused(s, guest('z'), { type: 'guess', value: 50 });

	s = act(s, guest(g1), { type: 'guess', value: 52 }); // 4 pts
	refused(s, guest(g1), { type: 'guess', value: 48 }); // repetido
	assert.equal(s.phase, 'guessing');

	s = act(s, guest(g2), { type: 'guess', value: 64 }); // distância 14 -> 2 pts
	assert.equal(s.phase, 'revealed');
	assert.equal(s.result?.guidePoints, 3); // média de 4 e 2
	const byId = new Map(s.players.map((p) => [p.id, p.score]));
	assert.equal(byId.get(g1), 4);
	assert.equal(byId.get(g2), 2);
	assert.equal(byId.get(s.guideId), 3);

	// Em revealed todo mundo vê o alvo e o resultado
	const v = mod.view(s, guest(g2));
	assert.equal(v.target, 50);
	assert.equal(v.result?.target, 50);
	assert.deepEqual(
		v.result?.entries.map((e) => [e.id, e.points]),
		[
			[g1, 4],
			[g2, 2]
		]
	);
});

test('skip: só a guia, só enquanto ninguém chutou; troca espectro e sobe o turn', () => {
	let s = start(['a', 'b', 'c']);
	const [g1] = guessersOf(s) as [string];
	assert.equal(mod.view(s, guest(s.guideId)).canSkip, true);
	assert.equal(mod.view(s, guest(g1)).canSkip, false);

	// Outro jogador (mesmo anfitrião) não troca
	refused(s, host(g1), { type: 'skip' });

	const beforeSpectrum = s.spectrumId;
	const beforeTurn = s.turn;
	s = act(s, guest(s.guideId), { type: 'skip' }, 99);
	assert.notEqual(s.spectrumId, beforeSpectrum);
	assert.equal(s.turn, beforeTurn + 1);
	assert.equal(s.round, 1);

	// Depois que alguém chuta, nem a guia troca mais
	s = act(s, guest(g1), { type: 'guess', value: 40 });
	assert.equal(mod.view(s, guest(s.guideId)).canSkip, false);
	refused(s, guest(s.guideId), { type: 'skip' });
});

test('ação com turn antigo é recusada (troca de espectro ou rodada anterior)', () => {
	let s = start(['a', 'b', 'c']);
	const [g1] = guessersOf(s) as [string];
	const staleTurn = s.turn;
	s = act(s, guest(s.guideId), { type: 'skip' }, 11);
	assert.equal(mod.act(s, guest(g1), { type: 'guess', value: 50, turn: staleTurn }, ctx()).ok, false);
	assert.equal(mod.act(s, guest(g1), { type: 'guess', value: 50, turn: s.turn }, ctx()).ok, true);
});

test('reveal antecipado: só anfitrião; quem não chutou fica com 0 e guia usa média de quem chutou', () => {
	let s = { ...start(['a', 'b', 'c']), target: 50 };
	const [g1, g2] = guessersOf(s) as [string, string];
	s = act(s, guest(g1), { type: 'guess', value: 50 }); // 4 pts
	refused(s, guest(g2), { type: 'reveal' });
	s = act(s, host('a'), { type: 'reveal' });
	assert.equal(s.phase, 'revealed');
	assert.equal(s.result?.guidePoints, 4);
	assert.deepEqual(
		s.result?.entries.map((e) => [e.id, e.guess, e.points]),
		[
			[g1, 50, 4],
			[g2, null, 0]
		]
	);
});

test('next percorre todas as guias e encerra na última rodada', () => {
	let s = start(['a', 'b', 'c'], 1);
	const seenGuides: string[] = [];
	for (let r = 1; r <= 3; r++) {
		assert.equal(s.phase, 'guessing');
		assert.equal(s.round, r);
		seenGuides.push(s.guideId);
		for (const id of guessersOf(s)) {
			s = act(s, guest(id), { type: 'guess', value: 50 });
		}
		assert.equal(s.phase, 'revealed');
		assert.equal(mod.isOver(s), false);
		refused(s, guest('b'), { type: 'next' });
		s = act(s, host('a'), { type: 'next' }, r + 20);
	}
	assert.deepEqual([...seenGuides].sort(), ['a', 'b', 'c']);
	assert.equal(s.phase, 'end');
	assert.equal(mod.isOver(s), true);
});

test('leave: chutador saindo revela se o resto já chutou e sai da fila de guias', () => {
	let s = { ...start(['a', 'b', 'c']), target: 50 };
	const [g1, g2] = guessersOf(s) as [string, string];
	s = act(s, guest(g1), { type: 'guess', value: 50 });
	s = mod.leave(s, g2);
	assert.equal(s.phase, 'revealed');
	assert.equal(s.queue.includes(g2), false);
	assert.equal(s.totalRounds, 2);
	assert.deepEqual(
		s.result?.entries.map((e) => e.id),
		[g1]
	);
});

test('leave: guia saindo durante guessing revela com guideLeft=true sem travar; menos de 2 ativos encerra', () => {
	let s = { ...start(['a', 'b', 'c']), target: 50 };
	const [g1] = guessersOf(s) as [string];
	s = act(s, guest(g1), { type: 'guess', value: 51 });
	const departedGuide = s.guideId;
	s = mod.leave(s, departedGuide);
	assert.equal(s.phase, 'revealed');
	assert.equal(s.result?.guideLeft, true);
	assert.equal(s.result?.guidePoints, 0);
	// Próxima rodada segue com os 2 que ficaram
	s = act(s, host(g1), { type: 'next' });
	assert.equal(s.phase, 'guessing');
	assert.notEqual(s.guideId, departedGuide);
	// Mais um saindo deixa só 1 ativo -> fim imediato
	const remaining = s.players.filter((p) => !p.left);
	s = mod.leave(s, remaining[0]!.id);
	assert.equal(s.phase, 'end');
	assert.equal(mod.isOver(s), true);
});

test('finish encerra direto no placar atual; carry evita repetir espectro na partida seguinte', () => {
	let s = start(['a', 'b', 'c']);
	const firstSpectrum = s.spectrumId;
	s = mod.finish(s);
	assert.equal(s.phase, 'end');
	assert.equal(mod.isOver(s), true);
	const carried = mod.carry(s);
	assert.deepEqual(carried.used, [firstSpectrum]);

	const next = mod.start(
		[
			{ id: 'a', name: 'A' },
			{ id: 'b', name: 'B' },
			{ id: 'c', name: 'C' }
		],
		{ laps: 1 },
		{ ...ctx(7), carry: carried }
	);
	assert.notEqual(next.spectrumId, firstSpectrum);
	assert.equal(next.used.length, 2);
});

test('parseSettings / parseAction / parseCarry validam entradas da rede', () => {
	assert.deepEqual(mod.defaultSettings(), { laps: 1 });
	assert.deepEqual(mod.parseSettings(undefined), { laps: 1 });
	assert.deepEqual(mod.parseSettings({ laps: 2 }), { laps: 2 });
	assert.deepEqual(mod.parseSettings({ laps: 3 }), { laps: 3 });
	for (const bad of [null, {}, { laps: 0 }, { laps: 4 }, { laps: 1.5 }, { laps: 1, extra: true }]) {
		assert.equal(mod.parseSettings(bad), null, JSON.stringify(bad));
	}

	assert.deepEqual(mod.parseAction({ type: 'guess', value: 50, turn: 1 }), { type: 'guess', value: 50, turn: 1 });
	assert.deepEqual(mod.parseAction({ type: 'skip', turn: 1 }), { type: 'skip', turn: 1 });
	assert.deepEqual(mod.parseAction({ type: 'reveal', turn: 2 }), { type: 'reveal', turn: 2 });
	assert.deepEqual(mod.parseAction({ type: 'next', turn: 3 }), { type: 'next', turn: 3 });
	for (const bad of [
		null,
		'guess',
		{ type: 'guess', value: -1, turn: 1 },
		{ type: 'guess', value: 101, turn: 1 },
		{ type: 'guess', value: '50', turn: 1 },
		{ type: 'guess', value: NaN, turn: 1 },
		{ type: 'guess', value: 50 },
		{ type: 'skip' },
		{ type: 'next', turn: 1.5 },
		{ type: 'outro', turn: 1 }
	]) {
		assert.equal(mod.parseAction(bad), null, JSON.stringify(bad));
	}

	assert.equal(mod.parseCarry({ used: ['s1'] }), null);
});
