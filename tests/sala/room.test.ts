import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createSeededRng } from '#lib/utils/seeded.ts';
import { PROTOCOL_VERSION, type ClientMessage } from '#lib/sala/protocol.ts';
import {
	createRoom,
	parseRoom,
	reduceRoom,
	roomSnapshot,
	serializeRoom,
	syncPresence,
	type RoomModules,
	type RoomResult,
	type RoomState
} from '#lib/sala/room.ts';
import { fakeModule, otherFakeModule, type FakeState } from './fakeModule.ts';

const fakeModules: RoomModules = { chutometro: fakeModule, cao: otherFakeModule };
const ctx = () => ({ rng: createSeededRng(1), now: 1000 });

function send(state: RoomState, clientId: string, msg: ClientMessage): RoomResult {
	return reduceRoom(state, { type: 'message', clientId, msg }, fakeModules, ctx());
}

function presence(state: RoomState, clientId: string, type: 'connect' | 'disconnect'): RoomState {
	return reduceRoom(state, { type, clientId }, fakeModules, ctx()).state;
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

/** Id do lugar de quem tem esse nome (o id é sorteado pelo servidor, não é o clientId). */
function idOf(state: RoomState, name: string): string {
	const member = state.members.find((m) => m.name === name);
	assert.ok(member, `sem membro ${name}`);
	return member.id;
}
const ids = (state: RoomState, ...names: string[]) => names.map((name) => idOf(state, name));

test('createRoom: espera, criador guardado até entrar, sem membros', () => {
	const room = createRoom('KQUW', fakeModule, 'c1', 500);
	assert.deepEqual(room, {
		v: PROTOCOL_VERSION,
		code: 'KQUW',
		gameId: 'chutometro',
		stage: 'lobby',
		hostId: '',
		creator: 'c1',
		gone: [],
		members: [],
		game: null,
		carry: undefined,
		carries: {},
		settings: { n: 0 },
		lastActivity: 500
	});
});

test('join: entra conectado e fora da espera; o id do lugar é sorteado, nunca o clientId', () => {
	const r = send(createRoom('KQUW', fakeModule, 'c1', 500), 'c1', join('Ana'));
	assert.equal(r.error, undefined);
	const [ana] = r.state.members;
	assert.ok(ana);
	assert.deepEqual({ ...ana, id: 'x' }, { id: 'x', clientId: 'c1', name: 'Ana', connected: true, waiting: false });
	assert.notEqual(ana.id, 'c1');
	assert.match(ana.id, /^[0-9a-z]{10}$/);
	assert.equal(r.state.hostId, ana.id);
	assert.equal(r.state.creator, null);
	assert.equal(r.state.lastActivity, 1000);
});

test('join: ids de lugar nunca se repetem, mesmo com o mesmo sorteio', () => {
	const room = roomWith('Ana', 'Beto', 'Caio', 'Duda');
	assert.equal(new Set(room.members.map((m) => m.id)).size, 4);
});

test('criador vira anfitrião mesmo se outra pessoa entrar antes dele', () => {
	let room = createRoom('KQUW', fakeModule, 'c1', 500);
	room = send(room, 'c2', join('Beto')).state;
	assert.equal(room.hostId, '');
	room = send(room, 'c1', join('Ana')).state;
	assert.equal(room.hostId, idOf(room, 'Ana'));
});

test('join de quem já é membro reconecta; na espera troca o nome se estiver livre', () => {
	let room = presence(roomWith('Ana', 'Beto'), 'c2', 'disconnect');
	const betoId = idOf(room, 'Beto');
	room = send(room, 'c2', join('Bia')).state;
	assert.deepEqual(room.members[1], { id: betoId, clientId: 'c2', name: 'Bia', connected: true, waiting: false });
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
	const betoId = idOf(room, 'Beto');
	const ask = send(room, 'c9', join('beto'));
	assert.equal(ask.error, 'name-offline');
	assert.equal(ask.state.members.length, 2);
	const r = send(room, 'c9', join('Beto', true));
	assert.equal(r.error, undefined);
	assert.deepEqual(r.state.members[1], { id: betoId, clientId: 'c9', name: 'Beto', connected: true, waiting: false });
	assert.deepEqual(r.replaced, ['c2']);
	assert.deepEqual(r.state.gone, [{ clientId: 'c2', code: 'replaced' }]);
	assert.equal(r.state.members.length, 2);
});

test('lápide: quem perdeu o lugar desconectado recebe o aviso ao voltar, uma vez só', () => {
	let room = presence(roomWith('Ana', 'Beto', 'Caio'), 'c2', 'disconnect');
	room = send(room, 'c9', join('Beto', true)).state;
	room = presence(room, 'c3', 'disconnect');
	const removed = send(room, 'c1', { t: 'remove', memberId: idOf(room, 'Caio') });
	assert.deepEqual(removed.state.gone, [
		{ clientId: 'c2', code: 'replaced' },
		{ clientId: 'c3', code: 'removed' }
	]);
	room = removed.state;

	const back = reduceRoom(room, { type: 'connect', clientId: 'c2' }, fakeModules, ctx());
	assert.deepEqual(back.replaced, ['c2']);
	assert.deepEqual(back.state.gone, [{ clientId: 'c3', code: 'removed' }]);
	const caio = reduceRoom(back.state, { type: 'connect', clientId: 'c3' }, fakeModules, ctx());
	assert.deepEqual(caio.kicked, ['c3']);
	assert.deepEqual(caio.state.gone, []);
	// Depois do aviso, o mesmo aparelho entra de novo como recém-chegado.
	const again = reduceRoom(caio.state, { type: 'connect', clientId: 'c3' }, fakeModules, ctx());
	assert.deepEqual(again.kicked, []);
	assert.equal(send(again.state, 'c3', join('Caio')).state.members.length, 3);
});

test('lápides guardam no máximo as 24 mais recentes', () => {
	let room = roomWith('Ana');
	for (let i = 0; i < 30; i++) {
		room = send(room, `x${i}`, join(`P${i}`)).state;
		room = presence(room, `x${i}`, 'disconnect');
		room = send(room, 'c1', { t: 'remove', memberId: idOf(room, `P${i}`) }).state;
	}
	assert.equal(room.gone.length, 24);
	assert.equal(room.gone[0]?.clientId, 'x6');
});

test('syncPresence: connected vem das conexões vivas (servidor reiniciado)', () => {
	const room = roomWith('Ana', 'Beto', 'Caio');
	const synced = syncPresence(room, new Set(['c2']));
	assert.deepEqual(
		synced.members.map((m) => m.connected),
		[false, true, false]
	);
	const same = syncPresence(synced, new Set(['c2']));
	assert.equal(same, synced);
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
	assert.deepEqual(game(r.state).players, ids(room, 'Ana', 'Beto'));
});

test('start: só anfitrião, mínimo 2, inclui desconectado e quem esperava', () => {
	let room = presence(roomWith('Ana', 'Beto', 'Caio'), 'c2', 'disconnect');
	const notHost = send(room, 'c3', { t: 'start' });
	assert.equal(notHost.error, 'invalid');
	assert.equal(notHost.state.stage, 'lobby');
	room = send(room, 'c1', { t: 'start' }).state;
	assert.equal(room.stage, 'playing');
	assert.deepEqual(game(room).players, ids(room, 'Ana', 'Beto', 'Caio'));
	// Caio-2 chega no meio, espera e entra na próxima.
	room = send(room, 'c4', join('Duda')).state;
	room = send(room, 'c1', { t: 'game', action: { type: 'end' } }).state;
	room = send(room, 'c1', { t: 'start' }).state;
	assert.deepEqual(game(room).players, ids(room, 'Ana', 'Beto', 'Caio', 'Duda'));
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
	const before = roomWith('Ana', 'Beto', 'Caio');
	const room = send(before, 'c1', { t: 'leave' }).state;
	assert.deepEqual(
		room.members.map((m) => m.id),
		ids(before, 'Beto', 'Caio')
	);
	assert.equal(room.hostId, idOf(before, 'Beto'));
});

test('sala esvaziada: quem entra primeiro vira anfitrião', () => {
	let room = send(roomWith('Ana'), 'c1', { t: 'leave' }).state;
	assert.deepEqual(room.members, []);
	room = send(room, 'c5', join('Eva')).state;
	assert.equal(room.hostId, idOf(room, 'Eva'));
});

test('leave na partida chama module.leave e tira da lista', () => {
	let room = send(roomWith('Ana', 'Beto', 'Caio'), 'c1', { t: 'start' }).state;
	const caio = idOf(room, 'Caio');
	room = send(room, 'c3', { t: 'leave' }).state;
	assert.deepEqual(game(room).left, [caio]);
	assert.equal(room.members.length, 2);
});

test('remove: só anfitrião, nunca ele mesmo; na partida chama module.leave; kicked traz o clientId', () => {
	const room = send(roomWith('Ana', 'Beto', 'Caio'), 'c1', { t: 'start' }).state;
	const [ana, beto, caio] = ids(room, 'Ana', 'Beto', 'Caio');
	assert.equal(send(room, 'c2', { t: 'remove', memberId: caio ?? '' }).error, 'invalid');
	assert.equal(send(room, 'c1', { t: 'remove', memberId: ana ?? '' }).error, 'invalid');
	assert.equal(send(room, 'c1', { t: 'remove', memberId: 'zz' }).error, 'invalid');
	const r = send(room, 'c1', { t: 'remove', memberId: beto ?? '' });
	assert.deepEqual(r.kicked, ['c2']);
	// Conectado: o aviso vai na hora, sem lápide.
	assert.deepEqual(r.state.gone, []);
	assert.deepEqual(game(r.state).left, [beto]);
	assert.deepEqual(
		r.state.members.map((m) => m.id),
		[ana, caio]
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

test('roomSnapshot: me pelo clientId, nenhum clientId no snapshot, view com isHost', () => {
	let room = presence(roomWith('Ana', 'Beto'), 'c2', 'disconnect');
	room = send(room, 'c9', join('Beto', true)).state;
	assert.equal(roomSnapshot(room, 'c1', fakeModule, 1234).game, null);
	room = send(room, 'c1', { t: 'start' }).state;
	const [ana, beto] = ids(room, 'Ana', 'Beto');

	const host = roomSnapshot(room, 'c1', fakeModule, 1234);
	assert.equal(host.now, 1234);
	assert.equal(host.me, ana);
	assert.deepEqual((host.game as { viewer: unknown }).viewer, { id: ana, isHost: true });

	const betoView = roomSnapshot(room, 'c9', fakeModule, 1234);
	assert.equal(betoView.me, beto);
	assert.deepEqual((betoView.game as { viewer: unknown }).viewer, { id: beto, isHost: false });
	assert.ok(betoView.members.every((m) => !('clientId' in m)));
	// O clientId é o segredo do aparelho: quem souber o do anfitrião entra como ele.
	const json = JSON.stringify(betoView);
	for (const secret of ['c1', 'c2', 'c9']) assert.ok(!json.includes(`"${secret}"`), secret);

	const outsider = roomSnapshot(room, 'zz', fakeModule, 1234);
	assert.equal(outsider.me, null);
	assert.deepEqual((outsider.game as { viewer: unknown }).viewer, { id: '', isHost: false });
	assert.equal(outsider.code, 'KQUW');
	assert.equal(outsider.stage, 'playing');
	assert.equal(outsider.hostId, ana);
});

test('parseRoom(serializeRoom(s)) devolve o mesmo estado; v diferente, lixo e null → null', () => {
	const lobby = roomWith('Ana', 'Beto');
	assert.deepEqual(parseRoom(serializeRoom(lobby)), lobby);
	const playing = send(lobby, 'c1', { t: 'start' }).state;
	assert.deepEqual(parseRoom(serializeRoom(playing)), playing);
	assert.equal(parseRoom(JSON.stringify({ ...lobby, v: PROTOCOL_VERSION + 1 })), null);
	assert.equal(parseRoom(JSON.stringify({ ...lobby, gone: [{ clientId: 1 }] })), null);
	assert.equal(parseRoom(JSON.stringify({ ...lobby, creator: 3 })), null);
	assert.equal(parseRoom(JSON.stringify({ ...lobby, members: 'x' })), null);
	assert.equal(parseRoom(JSON.stringify({ ...lobby, carries: 'x' })), null);
	assert.equal(parseRoom('lixo'), null);
	assert.equal(parseRoom(null), null);
});

test('switch: só anfitrião fora da partida; mantém membros, limpa waiting e reseta settings', () => {
	let room = send(roomWith('Ana', 'Beto'), 'c1', { t: 'settings', settings: { n: 5 } }).state;
	// Não anfitrião e mesmo jogo são recusados
	assert.equal(send(room, 'c2', { t: 'switch', gameId: 'cao' }).error, 'invalid');
	assert.equal(send(room, 'c1', { t: 'switch', gameId: 'chutometro' }).error, 'invalid');
	// Jogo não registrado nos módulos -> invalid
	assert.equal(send(room, 'c1', { t: 'switch', gameId: 'paleta' }).error, 'invalid');

	// Durante partida não troca
	room = send(room, 'c1', { t: 'start' }).state;
	room = send(room, 'c3', join('Caio')).state; // waiting: true
	assert.equal(room.members[2]?.waiting, true);
	assert.equal(send(room, 'c1', { t: 'switch', gameId: 'cao' }).error, 'invalid');

	// Encerra a partida (stage = ended) e troca para 'cao'
	room = send(room, 'c1', { t: 'finish' }).state;
	assert.equal(room.stage, 'ended');
	const switched = send(room, 'c1', { t: 'switch', gameId: 'cao' });
	assert.equal(switched.error, undefined);
	assert.equal(switched.state.gameId, 'cao');
	assert.equal(switched.state.stage, 'lobby');
	assert.equal(switched.state.game, null);
	assert.deepEqual(switched.state.settings, { n: 99 });
	assert.equal(switched.state.members.length, 3);
	assert.equal(switched.state.members.every((m) => !m.waiting), true);
	assert.equal(switched.state.hostId, room.hostId);
});

test('switch: guarda e restaura o carry de cada jogo quando a sala volta pro jogo anterior', () => {
	let room = roomWith('Ana', 'Beto', 'Caio');
	// Joga chutometro (carry = { played: 3 })
	room = send(room, 'c1', { t: 'start' }).state;
	room = send(room, 'c1', { t: 'game', action: { type: 'end' } }).state;
	assert.deepEqual(room.carry, { played: 3 });

	// Troca para cao -> carry limpo, chutometro guardado em carries
	room = send(room, 'c1', { t: 'switch', gameId: 'cao' }).state;
	assert.equal(room.carry, undefined);
	assert.deepEqual(room.carries, { chutometro: { played: 3 } });

	// Joga cao e encerra (carry = { played: 3 })
	room = send(room, 'c1', { t: 'start' }).state;
	room = send(room, 'c1', { t: 'finish' }).state;
	assert.deepEqual(room.carry, { played: 3 });

	// Volta para chutometro -> restaura o carry do chutometro e guarda o do cao
	room = send(room, 'c1', { t: 'switch', gameId: 'chutometro' }).state;
	assert.deepEqual(room.carry, { played: 3 });
	assert.deepEqual(room.carries, { chutometro: { played: 3 }, cao: { played: 3 } });
	assert.deepEqual(parseRoom(serializeRoom(room)), room);

	// Nova partida no chutometro recebe o carry restaurado
	room = send(room, 'c1', { t: 'start' }).state;
	assert.deepEqual(game(room).carryIn, { played: 3 });
});
