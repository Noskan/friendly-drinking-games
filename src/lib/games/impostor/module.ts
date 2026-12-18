// Módulo do Impostor para a sala do servidor (cada um no seu celular). Recebe os pares por parâmetro
// (quem importa o data.json é o servidor), então roda no Node para os testes.
// Cada rodada é uma partida da sala: o carry leva rodada, turn e pares usados para a próxima.
import type { GameModule } from '#lib/sala/module.ts';
import type { Rng } from '#lib/utils/random.ts';
import { dealRound, drawPair, orientPair } from './deal.ts';
import type {
	ImpostorData,
	ImpostorSalaAction,
	ImpostorSalaCarry,
	ImpostorSalaSettings,
	ImpostorSalaState,
	ImpostorSalaView
} from './types.ts';

export type ImpostorModule = GameModule<
	ImpostorSalaState,
	ImpostorSalaAction,
	ImpostorSalaView,
	ImpostorSalaCarry,
	ImpostorSalaSettings
>;

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const isIdOrNull = (value: unknown): value is string | null => value === null || typeof value === 'string';

export function createImpostorModule(data: ImpostorData): ImpostorModule {
	if (data.pairs.length === 0) throw new Error('Impostor: nenhum par para sortear.');

	/** Quem recebe palavra e ainda está na rodada, na ordem de entrada. */
	function receivers(s: ImpostorSalaState): string[] {
		return s.players.filter((p) => !p.left && p.id !== s.outId).map((p) => p.id);
	}

	/** Sorteia o próximo par, já orientado, e marca como usado. */
	function withPair(s: ImpostorSalaState, rng: Rng): ImpostorSalaState {
		const drawn = drawPair(data.pairs, s.used, rng);
		return { ...s, pair: orientPair(drawn.pair, rng), used: drawn.used };
	}

	return {
		id: 'impostor',
		minPlayers: 3,
		maxPlayers: 12,

		defaultSettings: () => ({ outId: null }),

		parseSettings(raw) {
			if (raw === undefined) return { outId: null };
			if (!isRecord(raw) || Object.keys(raw).some((k) => k !== 'outId')) return null;
			const outId = raw.outId ?? null;
			return isIdOrNull(outId) ? { outId } : null;
		},

		// O Impostor não recebe carry do celular: o que passa entre rodadas fica no servidor.
		parseCarry: () => null,

		parseAction(raw) {
			if (!isRecord(raw) || !Number.isInteger(raw.turn)) return null;
			const turn = raw.turn as number;
			switch (raw.type) {
				case 'draw':
				case 'cancel':
				case 'open-vote':
				case 'reveal':
					return { type: raw.type, turn };
				case 'vote':
					return typeof raw.target === 'string' ? { type: 'vote', turn, target: raw.target } : null;
				case 'deal': {
					if (!isIdOrNull(raw.impostor)) return null;
					const custom = raw.custom;
					if (custom === null) return { type: 'deal', turn, custom: null, impostor: raw.impostor };
					if (!isRecord(custom) || typeof custom.real !== 'string' || typeof custom.fake !== 'string') {
						return null;
					}
					return { type: 'deal', turn, custom: { real: custom.real, fake: custom.fake }, impostor: raw.impostor };
				}
				default:
					return null;
			}
		},

		start(players, _settings, ctx) {
			const base: ImpostorSalaState = {
				phase: 'talking',
				round: (ctx.carry?.round ?? 0) + 1,
				turn: (ctx.carry?.turn ?? 0) + 1,
				players: players.map((p) => ({ id: p.id, name: p.name, left: false })),
				outId: null,
				pair: null,
				impostorId: null,
				starterId: null,
				votes: {},
				used: ctx.carry?.used ?? []
			};
			const s = withPair(base, ctx.rng);
			const pair = s.pair as NonNullable<ImpostorSalaState['pair']>;
			const deal = dealRound({ players: receivers(s), real: pair.real, fake: pair.fake }, ctx.rng);
			return { ...s, impostorId: deal.impostor, starterId: deal.starter };
		},

		act() {
			return { ok: false, reason: 'ação desconhecida' };
		},

		leave: (s) => s,

		finish: (s) => s,

		view(s, viewer) {
			const me = s.players.find((p) => p.id === viewer.id);
			const role = !me ? 'watching' : me.id === s.outId ? 'out' : 'player';
			const revealed = s.phase === 'reveal';
			const sees = role === 'out' || revealed;
			const dealt = s.pair !== null && s.impostorId !== null;
			return {
				phase: s.phase,
				round: s.round,
				turn: s.turn,
				players: s.players.map((p) => ({ ...p, out: p.id === s.outId, voted: Object.hasOwn(s.votes, p.id) })),
				role,
				starterId: s.starterId,
				myWord: role === 'player' && dealt && s.pair ? (viewer.id === s.impostorId ? s.pair.fake : s.pair.real) : null,
				myVote: s.votes[viewer.id] ?? null,
				pair: sees ? s.pair : null,
				impostorId: sees ? s.impostorId : null,
				votes: revealed ? s.votes : null
			};
		},

		isOver: (s) => s.phase === 'reveal' || s.phase === 'cancelled',

		carry: (s) => ({ round: s.round, turn: s.turn, used: s.used })
	};
}
