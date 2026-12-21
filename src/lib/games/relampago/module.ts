// Módulo do Relâmpago para a sala do servidor. Cada aparelho mede a própria prova e manda um número; aqui ficam a
// conferência (faixa, hora e prova certa), quem perde copinho e o sorteio da próxima prova, já marcada para
// depois do resultado. Sem dados externos: as provas são código.
import type { GameModule } from '#lib/sala/module.ts';
import { randomInt, type Rng } from '#lib/utils/random.ts';
import {
	cleanValue,
	CLOSE_GRACE_MS,
	drawProva,
	MAX_PLAYERS,
	MIN_PLAYERS,
	provaLosers,
	RESULT_MS,
	SIGNAL_MAX_MS,
	SIGNAL_MIN_MS,
	sortEntries,
	STARTING_LIVES
} from './rules.ts';
import { provaEdges } from './timeline.ts';
import type {
	RelampagoAction,
	RelampagoPlayer,
	RelampagoResult,
	RelampagoSettings,
	RelampagoState,
	RelampagoView
} from './types.ts';

export type RelampagoModule = GameModule<
	RelampagoState,
	RelampagoAction,
	RelampagoView,
	null,
	RelampagoSettings
>;

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const isAlive = (p: RelampagoPlayer) => p.lives > 0;
const alive = (s: RelampagoState) => s.players.filter(isAlive);
const hasResult = (s: RelampagoState, id: string) => s.prova !== null && Object.hasOwn(s.prova.results, id);
const allAliveSent = (s: RelampagoState) => alive(s).every((p) => hasResult(s, p.id));

/** Sorteia a prova `index`, abrindo em `openedAt`. */
function withNewProva(s: RelampagoState, index: number, openedAt: number, rng: Rng): RelampagoState {
	const { kind, bag } = drawProva(s.bag, s.last?.kind ?? s.prova?.kind ?? null, rng);
	const signalMs = kind === 'sinal' ? SIGNAL_MIN_MS + randomInt(SIGNAL_MAX_MS - SIGNAL_MIN_MS + 1, rng) : 0;
	return { ...s, bag, prova: { index, kind, openedAt, signalMs, results: {} } };
}

/** Fecha a prova aberta: tira copinhos, guarda o resultado e marca a próxima (ou acaba). */
function close(s: RelampagoState, now: number, rng: Rng): RelampagoState {
	const prova = s.prova!;
	const outcomes = alive(s).map((p) => ({
		id: p.id,
		name: p.name,
		sent: hasResult(s, p.id),
		value: prova.results[p.id] ?? null
	}));
	const losers = provaLosers(prova.kind, outcomes);
	const last: RelampagoResult = {
		index: prova.index,
		kind: prova.kind,
		entries: sortEntries(prova.kind, outcomes).map((e) => ({ ...e, lost: losers.includes(e.id) })),
		losers
	};
	const players = s.players.map((p) => {
		if (!losers.includes(p.id)) return p;
		const lives = p.lives - 1;
		return { ...p, lives, eliminatedRound: lives === 0 ? prova.index : null };
	});
	const closed: RelampagoState = { ...s, players, last };
	if (players.filter(isAlive).length <= 1) return { ...closed, phase: 'end', prova: null };
	return withNewProva(closed, prova.index + 1, now + RESULT_MS, rng);
}

export function createRelampagoModule(): RelampagoModule {
	return {
		id: 'relampago',
		minPlayers: MIN_PLAYERS,
		maxPlayers: MAX_PLAYERS,

		defaultSettings: () => ({}),

		parseSettings(raw) {
			if (raw === undefined) return {};
			return isRecord(raw) && Object.keys(raw).length === 0 ? {} : null;
		},

		parseCarry: () => null,

		parseAction(raw) {
			if (!isRecord(raw) || !Number.isInteger(raw.prova)) return null;
			const prova = raw.prova as number;
			switch (raw.type) {
				case 'result':
					return raw.value === null || (typeof raw.value === 'number' && Number.isFinite(raw.value))
						? { type: 'result', prova, value: raw.value }
						: null;
				case 'close':
					return { type: 'close', prova };
				default:
					return null;
			}
		},

		start(players, _settings, ctx) {
			const initial: RelampagoState = {
				phase: 'playing',
				players: players.map((p) => ({
					id: p.id,
					name: p.name,
					lives: STARTING_LIVES,
					eliminatedRound: null,
					left: false
				})),
				startedAt: ctx.now,
				prova: null,
				last: null,
				bag: []
			};
			return withNewProva(initial, 1, ctx.now, ctx.rng);
		},

		act(s, by, action, ctx) {
			const refuse = (reason: string) => ({ ok: false as const, reason });
			const prova = s.prova;
			if (s.phase !== 'playing' || !prova || action.prova !== prova.index) return refuse('a prova já mudou');
			const player = s.players.find((p) => p.id === by.id);
			if (!player || !isAlive(player)) return refuse('não está jogando');
			if (ctx.now < prova.openedAt) return refuse('a prova ainda não abriu');
			const { deadline } = provaEdges(prova);
			switch (action.type) {
				case 'result': {
					if (hasResult(s, by.id)) return refuse('já mandou');
					if (ctx.now > deadline + CLOSE_GRACE_MS) return refuse('o tempo acabou');
					const value = cleanValue(prova.kind, action.value);
					if (value === undefined) return refuse('resultado fora da faixa');
					const next = { ...s, prova: { ...prova, results: { ...prova.results, [by.id]: value } } };
					return { ok: true, state: allAliveSent(next) ? close(next, ctx.now, ctx.rng) : next };
				}
				case 'close':
					if (!allAliveSent(s) && ctx.now < deadline + CLOSE_GRACE_MS) return refuse('ainda dá tempo');
					return { ok: true, state: close(s, ctx.now, ctx.rng) };
			}
		},

		// Sem a hora aqui, a prova não fecha: se todos os vivos que restam mandaram, os aparelhos mandam `close`.
		leave(s, playerId) {
			const player = s.players.find((p) => p.id === playerId);
			if (!player || !isAlive(player) || s.phase === 'end') return s;
			const results = { ...s.prova?.results };
			delete results[playerId];
			const next: RelampagoState = {
				...s,
				prova: s.prova && { ...s.prova, results },
				players: s.players.map((p) =>
					p.id === playerId ? { ...p, lives: 0, eliminatedRound: s.prova?.index ?? null, left: true } : p
				)
			};
			return alive(next).length <= 1 ? { ...next, phase: 'end', prova: null } : next;
		},

		finish: (s) => ({ ...s, phase: 'end', prova: null }),

		view(s, viewer) {
			const prova = s.prova;
			return {
				phase: s.phase,
				startedAt: s.startedAt,
				players: s.players.map((p) => ({ ...p, sent: hasResult(s, p.id) })),
				me: s.players.some((p) => p.id === viewer.id) ? viewer.id : null,
				// Os resultados alheios da prova aberta não saem do servidor.
				prova: prova && {
					index: prova.index,
					kind: prova.kind,
					openedAt: prova.openedAt,
					signalMs: prova.signalMs
				},
				mine: prova && hasResult(s, viewer.id) ? { value: prova.results[viewer.id] ?? null } : null,
				last: s.last
			};
		},

		isOver: (s) => s.phase === 'end',

		carry: () => null
	};
}
