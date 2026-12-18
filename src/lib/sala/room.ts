// Regras da sala, independentes de jogo: entrar, sair, anfitrião, presença, começar e jogar de novo.
// Funções puras: o Durable Object guarda o estado, chama reduceRoom e manda roomSnapshot para cada um.
import type { AnyGameModule, ModuleCtx } from './module.ts';
import {
	MAX_MEMBERS,
	isRoomGameId,
	type ClientMessage,
	type RoomErrorCode,
	type RoomGameId,
	type RoomSnapshot,
	type RoomStage
} from './protocol.ts';

/** Versão do formato salvo no storage do Durable Object. Formato diferente zera a sala. */
const ROOM_VERSION = 1;

export interface Member {
	/** Id do lugar: nasce igual ao clientId de quem entrou e nunca muda. O jogo usa este id. */
	id: string;
	/** Aparelho que ocupa o lugar agora (muda quando alguém assume um lugar desconectado). */
	clientId: string;
	name: string;
	connected: boolean;
	waiting: boolean;
}

export interface RoomState {
	v: 1;
	code: string;
	gameId: RoomGameId;
	stage: RoomStage;
	/** Id do lugar do anfitrião. Vazio quando a sala esvaziou: quem entrar primeiro assume. */
	hostId: string;
	/** Na ordem de entrada. */
	members: Member[];
	game: unknown | null;
	/** O que o jogo leva de uma partida para a próxima na mesma sala. */
	carry: unknown;
	settings: unknown;
	lastActivity: number;
}

export type RoomEvent =
	| { type: 'connect'; clientId: string }
	| { type: 'disconnect'; clientId: string }
	| { type: 'message'; clientId: string; msg: ClientMessage };

export interface RoomResult {
	state: RoomState;
	/** Erro para quem mandou a mensagem. */
	error?: RoomErrorCode;
	/** clientIds a desconectar com 'removed' (tirados pelo anfitrião). */
	kicked: string[];
	/** clientIds a desconectar com 'replaced' (alguém assumiu o lugar deles). */
	replaced: string[];
}

export function createRoom(code: string, module: AnyGameModule, creatorClientId: string, now: number): RoomState {
	return {
		v: ROOM_VERSION,
		code,
		gameId: module.id,
		stage: 'lobby',
		hostId: creatorClientId,
		members: [],
		game: null,
		carry: undefined,
		settings: module.defaultSettings(),
		lastActivity: now
	};
}

function ok(state: RoomState, extra: Partial<Omit<RoomResult, 'state'>> = {}): RoomResult {
	return { state, kicked: [], replaced: [], ...extra };
}

function fail(state: RoomState, error: RoomErrorCode): RoomResult {
	return { state, error, kicked: [], replaced: [] };
}

const sameName = (a: string, b: string) => a.toLocaleLowerCase() === b.toLocaleLowerCase();

/** Fecha a partida quando o jogo diz que acabou. */
function settleGame(state: RoomState, module: AnyGameModule): RoomState {
	if (state.stage !== 'playing' || !module.isOver(state.game)) return state;
	return { ...state, stage: 'ended', carry: module.carry(state.game) };
}

/** Tira um membro da sala (saiu ou foi tirado). Na partida, o jogo trata como desistência. */
function removeMember(state: RoomState, memberId: string, module: AnyGameModule): RoomState {
	let next: RoomState = { ...state, members: state.members.filter((m) => m.id !== memberId) };
	if (next.stage === 'playing') next = settleGame({ ...next, game: module.leave(next.game, memberId) }, module);
	if (next.hostId === memberId) next = { ...next, hostId: next.members[0]?.id ?? '' };
	return next;
}

function setConnected(state: RoomState, clientId: string, connected: boolean): RoomState {
	if (!state.members.some((m) => m.clientId === clientId)) return state;
	return {
		...state,
		members: state.members.map((m) => (m.clientId === clientId ? { ...m, connected } : m))
	};
}

function join(state: RoomState, clientId: string, name: string, reclaim: boolean): RoomResult {
	const self = state.members.find((m) => m.clientId === clientId);
	if (self) {
		// Reconexão. Na espera e no placar dá para trocar o nome, se estiver livre.
		let member = { ...self, connected: true };
		if (state.stage !== 'playing' && !sameName(self.name, name)) {
			if (state.members.some((m) => m.id !== self.id && sameName(m.name, name))) {
				return fail(setConnected(state, clientId, true), 'name-taken');
			}
			member = { ...member, name };
		}
		return ok({ ...state, members: state.members.map((m) => (m.id === self.id ? member : m)) });
	}

	const other = state.members.find((m) => sameName(m.name, name));
	if (other) {
		if (other.connected) return fail(state, 'name-taken');
		if (!reclaim) return fail(state, 'name-offline');
		const member = { ...other, clientId, connected: true };
		return ok(
			{ ...state, members: state.members.map((m) => (m.id === other.id ? member : m)) },
			{ replaced: [other.clientId] }
		);
	}

	if (state.members.length >= MAX_MEMBERS) return fail(state, 'full');
	const member: Member = { id: clientId, clientId, name, connected: true, waiting: state.stage === 'playing' };
	const hostId = state.hostId === '' ? member.id : state.hostId;
	return ok({ ...state, hostId, members: [...state.members, member] });
}

function handleMessage(
	state: RoomState,
	clientId: string,
	msg: ClientMessage,
	module: AnyGameModule,
	ctx: ModuleCtx
): RoomResult {
	if (msg.t === 'join') return join({ ...state, lastActivity: ctx.now }, clientId, msg.name, msg.reclaim);

	const member = state.members.find((m) => m.clientId === clientId);
	if (!member) return fail(state, 'invalid');
	const isHost = member.id === state.hostId;
	const s: RoomState = { ...state, lastActivity: ctx.now };

	switch (msg.t) {
		case 'leave':
			return ok(removeMember(s, member.id, module));

		case 'remove': {
			const target = s.members.find((m) => m.id === msg.memberId);
			if (!isHost || !target || target.id === member.id) return fail(state, 'invalid');
			return ok(removeMember(s, target.id, module), { kicked: [target.clientId] });
		}

		case 'start': {
			if (!isHost || s.stage === 'playing') return fail(state, 'invalid');
			const count = s.members.length;
			if (count < module.minPlayers || count > module.maxPlayers) return fail(state, 'not-enough');
			const members = s.members.map((m) => (m.waiting ? { ...m, waiting: false } : m));
			const players = members.map((m) => ({ id: m.id, name: m.name }));
			const game = module.start(players, s.settings, { ...ctx, carry: s.carry });
			return ok(settleGame({ ...s, members, stage: 'playing', game }, module));
		}

		case 'finish': {
			if (!isHost || s.stage !== 'playing') return fail(state, 'invalid');
			const game = module.finish(s.game);
			return ok({ ...s, stage: 'ended', game, carry: module.carry(game) });
		}

		case 'settings': {
			if (!isHost || s.stage === 'playing') return fail(state, 'invalid');
			const settings = module.parseSettings(msg.settings);
			if (settings === null) return fail(state, 'invalid');
			return ok({ ...s, settings });
		}

		case 'carry': {
			if (!isHost || s.stage === 'playing') return fail(state, 'invalid');
			if (s.carry !== undefined) return ok(s);
			const carry = module.parseCarry(msg.carry);
			if (carry === null) return fail(state, 'invalid');
			return ok({ ...s, carry });
		}

		case 'game': {
			if (s.stage !== 'playing') return fail(state, 'invalid');
			const action = module.parseAction(msg.action);
			if (action === null) return fail(state, 'invalid');
			const result = module.act(s.game, { id: member.id, isHost }, action, ctx);
			if (!result.ok) return fail(state, 'invalid');
			return ok(settleGame({ ...s, game: result.state }, module));
		}
	}
}

export function reduceRoom(state: RoomState, event: RoomEvent, module: AnyGameModule, ctx: ModuleCtx): RoomResult {
	switch (event.type) {
		case 'connect':
			return ok(setConnected(state, event.clientId, true));
		case 'disconnect':
			return ok(setConnected(state, event.clientId, false));
		case 'message':
			return handleMessage(state, event.clientId, event.msg, module, ctx);
	}
}

export function roomSnapshot(state: RoomState, clientId: string, module: AnyGameModule): RoomSnapshot {
	const me = state.members.find((m) => m.clientId === clientId)?.id ?? null;
	const isHost = me !== null && me === state.hostId;
	return {
		code: state.code,
		gameId: state.gameId,
		stage: state.stage,
		hostId: state.hostId,
		me,
		members: state.members.map(({ id, name, connected, waiting }) => ({ id, name, connected, waiting })),
		settings: state.settings,
		game: state.game === null ? null : module.view(state.game, { id: me ?? '', isHost })
	};
}

export function serializeRoom(state: RoomState): string {
	return JSON.stringify(state);
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isMember(value: unknown): value is Member {
	return (
		isRecord(value) &&
		typeof value.id === 'string' &&
		typeof value.clientId === 'string' &&
		typeof value.name === 'string' &&
		typeof value.connected === 'boolean' &&
		typeof value.waiting === 'boolean'
	);
}

const STAGES: readonly RoomStage[] = ['lobby', 'playing', 'ended'];

/** Lê o estado salvo. Formato antigo, quebrado ou ausente vira null (a sala recomeça do zero). */
export function parseRoom(raw: string | null | undefined): RoomState | null {
	if (typeof raw !== 'string') return null;
	let data: unknown;
	try {
		data = JSON.parse(raw);
	} catch {
		return null;
	}
	if (
		!isRecord(data) ||
		data.v !== ROOM_VERSION ||
		typeof data.code !== 'string' ||
		!isRoomGameId(data.gameId) ||
		!STAGES.includes(data.stage as RoomStage) ||
		typeof data.hostId !== 'string' ||
		!Array.isArray(data.members) ||
		!data.members.every(isMember) ||
		typeof data.lastActivity !== 'number'
	) {
		return null;
	}
	return {
		v: ROOM_VERSION,
		code: data.code,
		gameId: data.gameId,
		stage: data.stage as RoomStage,
		hostId: data.hostId,
		members: data.members,
		game: data.game ?? null,
		carry: data.carry,
		settings: data.settings,
		lastActivity: data.lastActivity
	};
}
