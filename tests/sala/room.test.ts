import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createSeededRng } from '#lib/utils/seeded.ts';
import type { ClientMessage } from '#lib/sala/protocol.ts';
import {
	createRoom,
	parseRoom,
	reduceRoom,
	roomSnapshot,
	serializeRoom,
	type RoomResult,
	type RoomState
} from '#lib/sala/room.ts';
import { fakeModule, type FakeState } from './fakeModule.ts';

const ctx = () => ({ rng: createSeededRng(1), now: 1000 });

function send(state: RoomState, clientId: string, msg: ClientMessage): RoomResult {
	return reduceRoom(state, { type: 'message', clientId, msg }, fakeModule, ctx());
}

function presence(state: RoomState, clientId: string, type: 'connect' | 'disconnect'): RoomState {
	return reduceRoom(state, { type, clientId }, fakeModule, ctx()).state;
}

const join = (name: string, reclaim = false): ClientMessage => ({ t: 'join', name, reclaim });

/** Sala criada por c1 com essas pessoas já dentro, na ordem dada. */
function roomWith(...names: string[]): RoomState {
	let room = createRoom('KQUW', fakeModule, 'c1', 500);
	names.forEach((name, i) => {
		room = send(room, `c${i + 1}`, join(name)).state;
	});
	return room;
}

const game = (state: RoomState) => state.game as FakeState;

test('createRoom: espera, criador anfitrião, sem membros', () => {
	const room = createRoom('KQUW', fakeModule, 'c1', 500);
	assert.deepEqual(room, {
		v: 1,
		code: 'KQUW',
		gameId: 'chutometro',
		stage: 'lobby',
		hostId: 'c1',
		members: [],
		game: null,
		carry: undefined,
		settings: { n: 0 },
		lastActivity: 500
	});
});

test('join: entra conectado e fora da espera', () => {
	const r = send(createRoom('KQUW', fakeModule, 'c1', 500), 'c1', join('Ana'));
	assert.equal(r.error, undefined);
	assert.deepEqual(r.state.members, [{ id: 'c1', clientId: 'c1', name: 'Ana', connected: true, waiting: false }]);
	assert.equal(r.state.lastActivity, 1000);
});

test('join de quem já é membro reconecta; na espera troca o nome se estiver livre', () => {
	let room = presence(roomWith('Ana', 'Beto'), 'c2', 'disconnect');
	room = send(room, 'c2', join('Bia')).state;
	assert.deepEqual(room.members[1], { id: 'c2', clientId: 'c2', name: 'Bia', connected: true, waiting: false });
	const r = send(room, 'c2', join('ana'));
	assert.equal(r.error, 'name-taken');
	assert.equal(r.state.members[1]?.name, 'Bia');
});

test('join: nome em uso por alguém conectado → name-taken', () => {
	const r = send(roomWith('Ana'), 'c2', join('ana'));
	assert.equal(r.error, 'name-taken');
	assert.equal(r.state.members.length, 1);
});

test('join: nome de alguém desconectado → name-offline; com reclaim assume o lugar', () => {
	const room = presence(roomWith('Ana', 'Beto'), 'c2', 'disconnect');
	const ask = send(room, 'c9', join('beto'));
	assert.equal(ask.error, 'name-offline');
	assert.equal(ask.state.members.length, 2);
	const r = send(room, 'c9', join('Beto', true));
	assert.equal(r.error, undefined);
	assert.deepEqual(r.state.members[1], { id: 'c2', clientId: 'c9', name: 'Beto', connected: true, waiting: false });
	assert.deepEqual(r.replaced, ['c2']);
	assert.equal(r.state.members.length, 2);
});

test('join: 13ª pessoa → full', () => {
	const room = roomWith(...Array.from({ length: 12 }, (_, i) => `P${i}`));
	const r = send(room, 'c13', join('Treze'));
	assert.equal(r.error, 'full');
	assert.equal(r.state.members.length, 12);
});

test('join com partida em andamento → waiting', () => {
	const room = send(roomWith('Ana', 'Beto'), 'c1', { t: 'start' }).state;
	const r = send(room, 'c3', join('Caio'));
	assert.equal(r.state.members[2]?.waiting, true);
	assert.deepEqual(game(r.state).players, ['c1', 'c2']);
});

test('start: só anfitrião, mínimo 2, inclui desconectado e quem esperava', () => {
	let room = presence(roomWith('Ana', 'Beto', 'Caio'), 'c2', 'disconnect');
	const notHost = send(room, 'c3', { t: 'start' });
	assert.equal(notHost.error, 'invalid');
	assert.equal(notHost.state.stage, 'lobby');
	room = send(room, 'c1', { t: 'start' }).state;
	assert.equal(room.stage, 'playing');
	assert.deepEqual(game(room).players, ['c1', 'c2', 'c3']);
	// Caio-2 chega no meio, espera e entra na próxima.
	room = send(room, 'c4', join('Duda')).state;
	room = send(room, 'c1', { t: 'game', action: { type: 'end' } }).state;
	room = send(room, 'c1', { t: 'start' }).state;
	assert.deepEqual(game(room).players, ['c1', 'c2', 'c3', 'c4']);
	assert.equal(room.members[3]?.waiting, false);
});

test('start com 1 pessoa → not-enough', () => {
	const r = send(roomWith('Ana'), 'c1', { t: 'start' });
	assert.equal(r.error, 'not-enough');
	assert.equal(r.state.stage, 'lobby');
});

test('ação que termina a partida → ended e carry guardado; start seguinte recebe o carry', () => {
	let room = send(roomWith('Ana', 'Beto'), 'c1', { t: 'start' }).state;
	const bad = send(room, 'c2', { t: 'game', action: { type: 'end' } });
	assert.equal(bad.error, 'invalid');
	const malformed = send(room, 'c1', { t: 'game', action: { type: 'xyz' } });
	assert.equal(malformed.error, 'invalid');
	room = send(room, 'c1', { t: 'game', action: { type: 'end' } }).state;
	assert.equal(room.stage, 'ended');
	assert.deepEqual(room.carry, { played: 2 });
	room = send(room, 'c1', { t: 'start' }).state;
	assert.deepEqual(game(room).carryIn, { played: 2 });
});

test('finish: só anfitrião, só em playing', () => {
	let room = roomWith('Ana', 'Beto');
	assert.equal(send(room, 'c1', { t: 'finish' }).error, 'invalid');
	room = send(room, 'c1', { t: 'start' }).state;
	assert.equal(send(room, 'c2', { t: 'finish' }).error, 'invalid');
	room = send(room, 'c1', { t: 'finish' }).state;
	assert.equal(room.stage, 'ended');
	assert.equal(game(room).over, true);
	assert.deepEqual(room.carry, { played: 2 });
});

test('leave na espera remove; anfitrião saindo passa o posto ao próximo da lista', () => {
	const room = send(roomWith('Ana', 'Beto', 'Caio'), 'c1', { t: 'leave' }).state;
	assert.deepEqual(
		room.members.map((m) => m.id),
		['c2', 'c3']
	);
	assert.equal(room.hostId, 'c2');
});

test('sala esvaziada: quem entra primeiro vira anfitrião', () => {
	let room = send(roomWith('Ana'), 'c1', { t: 'leave' }).state;
	assert.deepEqual(room.members, []);
	room = send(room, 'c5', join('Eva')).state;
	assert.equal(room.hostId, 'c5');
});

test('leave na partida chama module.leave e tira da lista', () => {
	let room = send(roomWith('Ana', 'Beto', 'Caio'), 'c1', { t: 'start' }).state;
	room = send(room, 'c3', { t: 'leave' }).state;
	assert.deepEqual(game(room).left, ['c3']);
	assert.equal(room.members.length, 2);
});

test('remove: só anfitrião, nunca ele mesmo; na partida chama module.leave; kicked traz o clientId', () => {
	let room = send(roomWith('Ana', 'Beto', 'Caio'), 'c1', { t: 'start' }).state;
	assert.equal(send(room, 'c2', { t: 'remove', memberId: 'c3' }).error, 'invalid');
	assert.equal(send(room, 'c1', { t: 'remove', memberId: 'c1' }).error, 'invalid');
	assert.equal(send(room, 'c1', { t: 'remove', memberId: 'zz' }).error, 'invalid');
	const r = send(room, 'c1', { t: 'remove', memberId: 'c2' });
	assert.deepEqual(r.kicked, ['c2']);
	assert.deepEqual(game(r.state).left, ['c2']);
	assert.deepEqual(
		r.state.members.map((m) => m.id),
		['c1', 'c3']
	);
});

test('settings: só anfitrião fora da partida; forma inválida → invalid', () => {
	let room = roomWith('Ana', 'Beto');
	assert.equal(send(room, 'c2', { t: 'settings', settings: { n: 5 } }).error, 'invalid');
	assert.equal(send(room, 'c1', { t: 'settings', settings: { n: 'x' } }).error, 'invalid');
	room = send(room, 'c1', { t: 'settings', settings: { n: 5 } }).state;
	assert.deepEqual(room.settings, { n: 5 });
	room = send(room, 'c1', { t: 'start' }).state;
	assert.deepEqual(game(room).settings, { n: 5 });
	assert.equal(send(room, 'c1', { t: 'settings', settings: { n: 6 } }).error, 'invalid');
});

test('carry: anfitrião manda uma vez; segunda vez é ignorada', () => {
	let room = roomWith('Ana', 'Beto');
	assert.equal(send(room, 'c2', { t: 'carry', carry: { played: 7 } }).error, 'invalid');
	room = send(room, 'c1', { t: 'carry', carry: { played: 7 } }).state;
	room = send(room, 'c1', { t: 'carry', carry: { played: 9 } }).state;
	assert.deepEqual(room.carry, { played: 7 });
});

test('mensagem de quem não é membro → invalid e estado igual', () => {
	const room = roomWith('Ana', 'Beto');
	const r = send(room, 'c9', { t: 'start' });
	assert.equal(r.error, 'invalid');
	assert.deepEqual(r.state, room);
});

test('connect/disconnect alternam connected', () => {
	let room = presence(roomWith('Ana'), 'c1', 'disconnect');
	assert.equal(room.members[0]?.connected, false);
	room = presence(room, 'c1', 'connect');
	assert.equal(room.members[0]?.connected, true);
	assert.deepEqual(presence(room, 'zz', 'disconnect'), room);
});

test('roomSnapshot: me pelo clientId, sem clientId nos membros, view com isHost', () => {
	let room = presence(roomWith('Ana', 'Beto'), 'c2', 'disconnect');
	room = send(room, 'c9', join('Beto', true)).state;
	assert.equal(roomSnapshot(room, 'c1', fakeModule).game, null);
	room = send(room, 'c1', { t: 'start' }).state;

	const host = roomSnapshot(room, 'c1', fakeModule);
	assert.equal(host.me, 'c1');
	assert.deepEqual((host.game as { viewer: unknown }).viewer, { id: 'c1', isHost: true });

	const beto = roomSnapshot(room, 'c9', fakeModule);
	assert.equal(beto.me, 'c2');
	assert.deepEqual((beto.game as { viewer: unknown }).viewer, { id: 'c2', isHost: false });
	assert.ok(beto.members.every((m) => !('clientId' in m)));

	const outsider = roomSnapshot(room, 'zz', fakeModule);
	assert.equal(outsider.me, null);
	assert.deepEqual((outsider.game as { viewer: unknown }).viewer, { id: '', isHost: false });
	assert.equal(outsider.code, 'KQUW');
	assert.equal(outsider.stage, 'playing');
	assert.equal(outsider.hostId, 'c1');
});

test('parseRoom(serializeRoom(s)) devolve o mesmo estado; v diferente, lixo e null → null', () => {
	const lobby = roomWith('Ana', 'Beto');
	assert.deepEqual(parseRoom(serializeRoom(lobby)), lobby);
	const playing = send(lobby, 'c1', { t: 'start' }).state;
	assert.deepEqual(parseRoom(serializeRoom(playing)), playing);
	assert.equal(parseRoom(JSON.stringify({ ...lobby, v: 2 })), null);
	assert.equal(parseRoom(JSON.stringify({ ...lobby, members: 'x' })), null);
	assert.equal(parseRoom('lixo'), null);
	assert.equal(parseRoom(null), null);
});
