// Regras da sala, independentes de jogo: entrar, sair, anfitrião, presença, começar e jogar de novo.
// Funções puras: o Durable Object guarda o estado, chama reduceRoom e manda roomSnapshot para cada um.
import type { AnyGameModule, ModuleCtx } from './module.ts';
import type { Rng } from '#lib/utils/random.ts';
import {
	MAX_MEMBERS,
	PROTOCOL_VERSION,
	isRoomGameId,
	type ClientMessage,
	type RoomErrorCode,
	type RoomGameId,
	type RoomSnapshot,
	type RoomStage
} from './protocol.ts';

/**
 * Versão do formato salvo no storage do Durable Object: a mesma do protocolo, para que subir
 * PROTOCOL_VERSION (mudança incompatível no protocolo, no estado da sala ou no de um jogo) zere as
 * salas salvas em vez de deixá-las quebradas.
 */
const ROOM_VERSION = PROTOCOL_VERSION;

/** Quantas lápides a sala guarda (as mais antigas saem). */
const MAX_GONE = 24;

export interface Member {
	/**
	 * Id do lugar, sorteado pelo servidor e público (vai para todo mundo no snapshot). Nunca muda; o jogo
	 * usa este id. Não é o clientId: esse é o segredo do aparelho e não sai do servidor.
	 */
	id: string;
	/** Aparelho que ocupa o lugar agora (muda quando alguém assume um lugar desconectado). */
	clientId: string;
	name: string;
	connected: boolean;
	waiting: boolean;
}

/** Aparelho que perdeu o lugar desconectado: recebe o aviso quando voltar. */
export interface Gone {
	clientId: string;
	code: 'replaced' | 'removed';
}

export interface RoomState {
	v: number;
	code: string;
	gameId: RoomGameId;
	stage: RoomStage;
	/**
	 * Id do lugar do anfitrião. Vazio antes de quem criou entrar e quando a sala esvazia (aí quem
	 * entrar primeiro assume).
	 */
	hostId: string;
	/** clientId de quem criou, até entrar (vira anfitrião). */
	creator: string | null;
	/** Lápides: avisos pendentes para quem perdeu o lugar sem estar conectado. */
	gone: Gone[];
	/** Na ordem de entrada. */
	members: Member[];
	game: unknown | null;
	/** O que o jogo atual leva de uma partida para a próxima na mesma sala. */
	carry: unknown;
	/** Histórico guardado por jogo para quando a sala troca de jogo e volta depois. */
	carries: Partial<Record<RoomGameId, unknown>>;
	settings: unknown;
	lastActivity: number;
}

/** Registro dos módulos de jogo conhecidos pelo servidor (ou pelos testes). */
export type RoomModules = Partial<Record<RoomGameId, AnyGameModule>>;

export type RoomEvent =
	| { type: 'connect'; clientId: string }
	| { type: 'disconnect'; clientId: string }
	| { type: 'message'; clientId: string; msg: ClientMessage };

export interface RoomResult {
	state: RoomState;
	/** Erro para quem mandou a mensagem. */
	error?: RoomErrorCode;
	/** clientIds a desconectar com 'removed' (tirados pelo anfitrião, agora ou ao voltar). */
	kicked: string[];
	/** clientIds a desconectar com 'replaced' (alguém assumiu o lugar deles, agora ou ao voltar). */
	replaced: string[];
}

export function createRoom(code: string, module: AnyGameModule, creatorClientId: string, now: number): RoomState {
	return {
		v: ROOM_VERSION,
		code,
		gameId: module.id,
		stage: 'lobby',
		hostId: '',
		creator: creatorClientId,
		gone: [],
		members: [],
		game: null,
		carry: undefined,
		carries: {},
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

const SEAT_ALPHABET = '0123456789abcdefghijklmnopqrstuvwxyz';

/** Id de lugar novo, diferente dos que já existem na sala. */
function newSeatId(state: RoomState, rng: Rng): string {
	for (;;) {
		let id = '';
		for (let i = 0; i < 10; i++) id += SEAT_ALPHABET[Math.floor(rng() * SEAT_ALPHABET.length)];
		if (!state.members.some((m) => m.id === id)) return id;
	}
}

function addGone(state: RoomState, entry: Gone): RoomState {
	const gone = [...state.gone.filter((g) => g.clientId !== entry.clientId), entry];
	return { ...state, gone: gone.slice(-MAX_GONE) };
}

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

function join(state: RoomState, clientId: string, name: string, reclaim: boolean, rng: Rng): RoomResult {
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
		const next = { ...state, members: state.members.map((m) => (m.id === other.id ? member : m)) };
		// O dono antigo está desconectado: o aviso fica guardado para quando ele voltar.
		return ok(addGone(next, { clientId: other.clientId, code: 'replaced' }), { replaced: [other.clientId] });
	}

	if (state.members.length >= MAX_MEMBERS) return fail(state, 'full');
	const member: Member = {
		id: newSeatId(state, rng),
		clientId,
		name,
		connected: true,
		waiting: state.stage === 'playing'
	};
	const isCreator = state.creator === clientId;
	const becomesHost = state.hostId === '' && (state.creator === null || isCreator);
	return ok({
		...state,
		hostId: becomesHost ? member.id : state.hostId,
		creator: isCreator ? null : state.creator,
		gone: state.gone.filter((g) => g.clientId !== clientId),
		members: [...state.members, member]
	});
}

function handleMessage(
	state: RoomState,
	clientId: string,
	msg: ClientMessage,
	module: AnyGameModule,
	modules: RoomModules,
	ctx: ModuleCtx
): RoomResult {
	if (msg.t === 'join') return join({ ...state, lastActivity: ctx.now }, clientId, msg.name, msg.reclaim, ctx.rng);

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
			let next = removeMember(s, target.id, module);
			// Desconectado: o aviso fica guardado para quando voltar (senão ficaria em "Entrando na sala…").
			if (!target.connected) next = addGone(next, { clientId: target.clientId, code: 'removed' });
			return ok(next, { kicked: [target.clientId] });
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

		case 'switch': {
			if (!isHost || s.stage === 'playing' || msg.gameId === s.gameId) return fail(state, 'invalid');
			const nextModule = modules[msg.gameId];
			if (!nextModule) return fail(state, 'invalid');
			const carries: Partial<Record<RoomGameId, unknown>> = { ...s.carries };
			if (s.carry !== undefined) carries[s.gameId] = s.carry;
			const members = s.members.map((m) => (m.waiting ? { ...m, waiting: false } : m));
			return ok({
				...s,
				gameId: msg.gameId,
				stage: 'lobby',
				members,
				game: null,
				carry: carries[msg.gameId],
				carries,
				settings: nextModule.defaultSettings()
			});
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

export function reduceRoom(state: RoomState, event: RoomEvent, modules: RoomModules, ctx: ModuleCtx): RoomResult {
	const module = modules[state.gameId];
	if (!module) return fail(state, 'invalid');
	switch (event.type) {
		case 'connect': {
			const gone = state.gone.find((g) => g.clientId === event.clientId);
			if (gone) {
				const next = { ...state, gone: state.gone.filter((g) => g !== gone) };
				return ok(next, gone.code === 'removed' ? { kicked: [gone.clientId] } : { replaced: [gone.clientId] });
			}
			return ok(setConnected(state, event.clientId, true));
		}
		case 'disconnect':
			return ok(setConnected(state, event.clientId, false));
		case 'message':
			return handleMessage(state, event.clientId, event.msg, module, modules, ctx);
	}
}

/**
 * Presença a partir das conexões abertas. Num deploy ou reinício as conexões caem sem o aviso de
 * fechamento chegar: ao acordar, a sala confere quem continua conectado.
 */
export function syncPresence(state: RoomState, liveClientIds: ReadonlySet<string>): RoomState {
	if (state.members.every((m) => m.connected === liveClientIds.has(m.clientId))) return state;
	return {
		...state,
		members: state.members.map((m) => ({ ...m, connected: liveClientIds.has(m.clientId) }))
	};
}

export function roomSnapshot(state: RoomState, clientId: string, module: AnyGameModule, now: number): RoomSnapshot {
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
		game: state.game === null ? null : module.view(state.game, { id: me ?? '', isHost }),
		now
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

function isGone(value: unknown): value is Gone {
	return (
		isRecord(value) && typeof value.clientId === 'string' && (value.code === 'replaced' || value.code === 'removed')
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
		(data.creator !== null && typeof data.creator !== 'string') ||
		!Array.isArray(data.gone) ||
		!data.gone.every(isGone) ||
		!Array.isArray(data.members) ||
		!data.members.every(isMember) ||
		!isRecord(data.carries) ||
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
		creator: data.creator as string | null,
		gone: data.gone,
		members: data.members,
		game: data.game ?? null,
		carry: data.carry,
		carries: data.carries as Partial<Record<RoomGameId, unknown>>,
		settings: data.settings,
		lastActivity: data.lastActivity
	};
}
