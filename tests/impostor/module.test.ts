import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createSeededRng } from '#lib/utils/seeded.ts';
import { pairKey } from '#lib/games/impostor/deal.ts';
import { createImpostorModule } from '#lib/games/impostor/module.ts';
import type {
	ImpostorData,
	ImpostorSalaAction,
	ImpostorSalaCarry,
	ImpostorSalaState
} from '#lib/games/impostor/types.ts';
import type { Viewer } from '#lib/sala/module.ts';

const data: ImpostorData = {
	pairs: [
		{ a: 'Alfa', b: 'Beta', category: 'x' },
		{ a: 'Gama', b: 'Delta', category: 'x' },
		{ a: 'Sigma', b: 'Zeta', category: 'x' }
	]
};

const mod = createImpostorModule(data);
const ctx = (seed = 7) => ({ rng: createSeededRng(seed), now: 0 });
const host = (id: string): Viewer => ({ id, isHost: true });
const guest = (id: string): Viewer => ({ id, isHost: false });

function start(ids: string[], outId: string | null = null, carry?: ImpostorSalaCarry, seed = 7): ImpostorSalaState {
	return mod.start(
		ids.map((id) => ({ id, name: id.toUpperCase() })),
		{ outId },
		{ ...ctx(seed), carry }
	);
}

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
/** Ação sem o turn: os helpers usam o do estado, como a página faz com o da tela. */
type Move = DistributiveOmit<ImpostorSalaAction, 'turn'>;
const onTurn = (s: ImpostorSalaState, move: Move) => ({ ...move, turn: s.turn }) as ImpostorSalaAction;

function act(s: ImpostorSalaState, by: Viewer, move: Move): ImpostorSalaState {
	const r = mod.act(s, by, onTurn(s, move), ctx());
	assert.ok(r.ok, `ação recusada: ${JSON.stringify(move)}`);
	return r.state;
}

const refused = (s: ImpostorSalaState, by: Viewer, move: Move) =>
	assert.equal(mod.act(s, by, onTurn(s, move), ctx()).ok, false, JSON.stringify(move));

/** O estado é JSON puro: o teste pode fixar quem é o impostor. */
const withImpostor = (s: ImpostorSalaState, id: string): ImpostorSalaState => ({ ...s, impostorId: id });

const keyOf = (s: ImpostorSalaState) => {
	assert.ok(s.pair);
	return pairKey(s.pair.real, s.pair.fake);
};

const fixtureKeys = data.pairs.map((p) => pairKey(p.a, p.b));

test('start sem ninguém de fora: conversa, rodada 1, impostor e quem começa entre os jogadores', () => {
	const s = start(['a', 'b', 'c']);
	assert.equal(s.phase, 'talking');
	assert.equal(s.round, 1);
	assert.equal(s.outId, null);
	assert.ok(s.impostorId !== null && ['a', 'b', 'c'].includes(s.impostorId));
	assert.ok(s.starterId !== null && ['a', 'b', 'c'].includes(s.starterId));
	assert.ok(s.pair);
	assert.notEqual(s.pair.real, s.pair.fake);
	assert.ok(fixtureKeys.includes(keyOf(s)));
	assert.deepEqual(s.used, [keyOf(s)]);
	assert.deepEqual(s.votes, {});
	assert.deepEqual(
		s.players,
		['a', 'b', 'c'].map((id) => ({ id, name: id.toUpperCase(), left: false }))
	);
});

test('view: impostor e outro jogador recebem as mesmas chaves e só a palavra muda', () => {
	const s = start(['a', 'b', 'c']);
	assert.ok(s.impostorId && s.pair);
	const other = ['a', 'b', 'c'].find((id) => id !== s.impostorId) as string;
	const vi = mod.view(s, guest(s.impostorId));
	const vo = mod.view(s, guest(other));
	assert.deepEqual(Object.keys(vi).sort(), Object.keys(vo).sort());
	assert.deepEqual({ ...vi, myWord: null }, { ...vo, myWord: null });
	assert.equal(vi.myWord, s.pair.fake);
	assert.equal(vo.myWord, s.pair.real);
	assert.equal(vi.role, 'player');
	assert.equal(vo.role, 'player');
});

test('view: antes da revelação ninguém recebe par, impostor nem votos', () => {
	const s = start(['a', 'b', 'c']);
	assert.ok(s.pair);
	for (const id of ['a', 'b', 'c']) {
		const v = mod.view(s, guest(id));
		assert.equal(v.pair, null);
		assert.equal(v.impostorId, null);
		assert.equal(v.votes, null);
		if (id !== s.impostorId) assert.ok(!JSON.stringify(v).includes(s.pair.fake));
	}
});

test('view: quem não está na rodada só acompanha', () => {
	const v = mod.view(start(['a', 'b', 'c']), guest('z'));
	assert.equal(v.role, 'watching');
	assert.equal(v.myWord, null);
	assert.equal(v.pair, null);
	assert.equal(v.players.length, 3);
});

test('carry: rodada e turn sobem e par não repete até o baralho acabar', () => {
	const ids = ['a', 'b', 'c'];
	const r1 = start(ids);
	const r2 = start(ids, null, mod.carry(r1));
	const r3 = start(ids, null, mod.carry(r2));
	assert.deepEqual([r1.round, r2.round, r3.round], [1, 2, 3]);
	assert.equal(new Set([keyOf(r1), keyOf(r2), keyOf(r3)]).size, 3);
	assert.ok(r2.turn > r1.turn && r3.turn > r2.turn);
	const r4 = start(ids, null, mod.carry(r3));
	assert.equal(r4.round, 4);
	assert.equal(r4.used.length, 1);
	assert.ok(r4.turn > r3.turn);
});

test('parseSettings', () => {
	assert.deepEqual(mod.parseSettings(undefined), { outId: null });
	assert.deepEqual(mod.parseSettings({ outId: 'a' }), { outId: 'a' });
	assert.deepEqual(mod.parseSettings({ outId: null }), { outId: null });
	assert.equal(mod.parseSettings({ outId: 3 }), null);
	assert.equal(mod.parseSettings({ outId: 'a', x: 1 }), null);
	assert.equal(mod.parseSettings('x'), null);
});

test('parseAction recusa lixo', () => {
	for (const raw of [
		{},
		null,
		{ type: 'vote', turn: 1 },
		{ type: 'vote', target: 'a', turn: '1' },
		{ type: 'deal', turn: 1, custom: { real: 'a' }, impostor: null },
		{ type: 'deal', turn: 1, custom: null, impostor: 3 },
		{ type: 'nada', turn: 1 }
	]) {
		assert.equal(mod.parseAction(raw), null, JSON.stringify(raw));
	}
	assert.deepEqual(mod.parseAction({ type: 'deal', turn: 1, custom: null, impostor: null }), {
		type: 'deal',
		turn: 1,
		custom: null,
		impostor: null
	});
	assert.deepEqual(mod.parseAction({ type: 'deal', turn: 1, custom: { real: 'A', fake: 'B' }, impostor: 'b' }), {
		type: 'deal',
		turn: 1,
		custom: { real: 'A', fake: 'B' },
		impostor: 'b'
	});
	assert.deepEqual(mod.parseAction({ type: 'vote', turn: 2, target: 'b' }), { type: 'vote', turn: 2, target: 'b' });
	assert.deepEqual(mod.parseAction({ type: 'open-vote', turn: 2 }), { type: 'open-vote', turn: 2 });
});

test('parseCarry devolve sempre null', () => {
	assert.equal(mod.parseCarry({ round: 1, turn: 1, used: [] }), null);
});

