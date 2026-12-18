// Módulo do Paleta para a sala do servidor (cada um no seu celular). Recebe as listas de figuras por
// parâmetro (quem importa os JSONs é o servidor), então roda no Node para os testes.
// Jogo com tempo sem relógio no servidor: o estado guarda horários, os celulares calculam a fase a partir
// deles (timeline.ts) e avisam no prazo (`lock` automático e `close`); aqui só se confere a hora.
import type { GameModule } from '#lib/sala/module.ts';
import { hsvToRgb8, scoreColors } from './color.ts';
import { createModes, DEFAULT_ROUNDS, findMode, MIN_ROUNDS, SALA_MIN_PLAYERS, type PaletaFiguras } from './modes.ts';
import {
	ADJUST_MS,
	CLOSE_GRACE_MS,
	LOCK_EARLY_MS,
	roundSchedule,
	SALA_RESULT_MS,
	SHOW_MS,
	TIME_STEP_MS
} from './timeline.ts';
import type {
	FiguraItem,
	Hsv,
	PaletaSalaAction,
	PaletaSalaClosedView,
	PaletaSalaPlayer,
	PaletaSalaRound,
	PaletaSalaSettings,
	PaletaSalaState,
	PaletaSalaView,
	Rgb8
} from './types.ts';

export type PaletaModule = GameModule<PaletaSalaState, PaletaSalaAction, PaletaSalaView, null, PaletaSalaSettings>;

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const isTime = (value: unknown, range: { min: number; max: number }): value is number =>
	typeof value === 'number' && value >= range.min && value <= range.max && value % TIME_STEP_MS === 0;

/** Posição possível das barras (NaN e infinito não passam nas comparações). */
const isHsv = ({ h, s, v }: Hsv): boolean => h >= 0 && h < 360 && s >= 0 && s <= 1 && v >= 0 && v <= 1;

const SETTINGS_KEYS = ['mode', 'rounds', 'showMs', 'adjustMs'];

export function createPaletaModule(figuras: PaletaFiguras): PaletaModule {
	const modes = createModes(figuras);

	const active = (s: PaletaSalaState): PaletaSalaPlayer[] => s.players.filter((p) => !p.left);
	const isActive = (s: PaletaSalaState, id: string) => active(s).some((p) => p.id === id);
	const hasLocked = (s: PaletaSalaState, id: string) => Object.hasOwn(s.open, id);
	const allLocked = (s: PaletaSalaState) => active(s).every((p) => hasLocked(s, p.id));

	const isOver = (s: PaletaSalaState) =>
		s.finished || s.closed.length >= s.plan.length || active(s).length === 0;

	/** Começo da rodada aberta: a primeira no `start`, as outras quando o resultado da anterior acaba. */
	function openStartsAt(s: PaletaSalaState): number {
		const last = s.closed.at(-1);
		return last ? last.closedAt + SALA_RESULT_MS : s.startedAt;
	}

	const schedule = (s: PaletaSalaState) => roundSchedule(openStartsAt(s), s.showMs, s.adjustMs);

	/** Fecha a rodada aberta: quem não travou fica com a posição inicial das barras. */
	function closeRound(s: PaletaSalaState, round: PaletaSalaRound, now: number): PaletaSalaState {
		const guesses: Record<string, Rgb8> = {};
		const scores: Record<string, number> = {};
		for (const { id } of active(s)) {
			const guess = s.open[id] ?? hsvToRgb8(round.start);
			guesses[id] = guess;
			scores[id] = scoreColors(round.target, guess);
		}
		return { ...s, open: {}, closed: [...s.closed, { closedAt: now, guesses, scores }] };
	}

	function closedView(s: PaletaSalaState, index: number): PaletaSalaClosedView[] {
		const round = s.plan[index];
		const closed = s.closed[index];
		if (!round || !closed) return [];
		const scores = Object.values(closed.scores);
		const results = s.players.flatMap(({ id }) => {
			const guess = closed.guesses[id];
			const score = closed.scores[id];
			if (!guess || score === undefined) return [];
			return [{ id, guess, position: 1 + scores.filter((other) => other > score).length }];
		});
		return [
			{
				index,
				closedAt: closed.closedAt,
				target: round.target,
				item: round.item,
				label: round.label,
				results: results.sort((x, y) => x.position - y.position)
			}
		];
	}

	return {
		id: 'paleta',
		minPlayers: SALA_MIN_PLAYERS,
		maxPlayers: 12,

		defaultSettings: () => ({
			mode: 'classico',
			rounds: DEFAULT_ROUNDS,
			showMs: SHOW_MS.default,
			adjustMs: ADJUST_MS.default
		}),

		parseSettings(raw) {
			if (!isRecord(raw) || Object.keys(raw).some((k) => !SETTINGS_KEYS.includes(k))) return null;
			const { rounds, showMs, adjustMs } = raw;
			const mode = modes.find((m) => m.id === raw.mode);
			if (!mode || typeof rounds !== 'number' || !Number.isInteger(rounds)) return null;
			if (rounds < MIN_ROUNDS || rounds > mode.maxRounds) return null;
			if (!isTime(showMs, SHOW_MS) || !isTime(adjustMs, ADJUST_MS)) return null;
			return { mode: mode.id, rounds, showMs, adjustMs };
		},

		// Cada partida é independente: nada passa de uma para a outra.
		parseCarry: () => null,

		parseAction(raw) {
			if (!isRecord(raw) || !Number.isInteger(raw.round)) return null;
			const round = raw.round as number;
			if (raw.type === 'close') return { type: 'close', round };
			if (raw.type !== 'lock' || !isRecord(raw.guess)) return null;
			const { h, s, v } = raw.guess;
			if (typeof h !== 'number' || typeof s !== 'number' || typeof v !== 'number') return null;
			return { type: 'lock', round, guess: { h, s, v } };
		},

		start(players, settings, ctx) {
			const mode = findMode(modes, settings.mode);
			if (!mode) throw new Error(`Paleta: modo não registrado: ${settings.mode}`);
			const drawn = mode.draw(settings.rounds, ctx.rng);
			const plan = drawn.starts.flatMap((start, i): PaletaSalaRound[] => {
				const round = drawn.rounds[i];
				if (!round) return [];
				const item = (round.item as FiguraItem | undefined) ?? null;
				return [{ target: round.target, item, label: round.label ?? null, start }];
			});
			return {
				mode: mode.id,
				// Nos modos de figura não há o que memorizar: pinta de cabeça.
				showMs: mode.timings.showMs > 0 ? settings.showMs : 0,
				adjustMs: settings.adjustMs,
				startedAt: ctx.now,
				plan,
				players: players.map((p) => ({ id: p.id, name: p.name, left: false })),
				closed: [],
				open: {},
				finished: false
			};
		},

		act(s, by, action, ctx) {
			const refuse = (reason: string) => ({ ok: false as const, reason });
			const round = s.plan[s.closed.length];
			if (isOver(s) || !round) return refuse('a partida acabou');
			if (action.round !== s.closed.length) return refuse('outra rodada');
			if (!isActive(s, by.id)) return refuse('fora da partida');
			const { adjustAt, deadline } = schedule(s);
			switch (action.type) {
				case 'lock': {
					if (hasLocked(s, by.id)) return refuse('já travou');
					if (!isHsv(action.guess)) return refuse('cor inválida');
					if (ctx.now < adjustAt - LOCK_EARLY_MS) return refuse('ainda não é hora de pintar');
					const next = { ...s, open: { ...s.open, [by.id]: hsvToRgb8(action.guess) } };
					return { ok: true, state: allLocked(next) ? closeRound(next, round, ctx.now) : next };
				}
				case 'close':
					if (!allLocked(s) && ctx.now < deadline + CLOSE_GRACE_MS) return refuse('ainda dá tempo');
					return { ok: true, state: closeRound(s, round, ctx.now) };
			}
		},

		// Sem a hora aqui, a rodada não fecha: se todos os que restam travaram, os celulares mandam `close`.
		leave(s, playerId) {
			if (!isActive(s, playerId)) return s;
			return { ...s, players: s.players.map((p) => (p.id === playerId ? { ...p, left: true } : p)) };
		},

		finish: (s) => ({ ...s, finished: true }),

		view(s, viewer) {
			const over = isOver(s);
			const round = s.plan[s.closed.length];
			return {
				mode: s.mode,
				rounds: s.plan.length,
				showMs: s.showMs,
				adjustMs: s.adjustMs,
				startedAt: s.startedAt,
				players: s.players,
				me: s.players.some((p) => p.id === viewer.id) ? viewer.id : null,
				open:
					over || !round
						? null
						: {
								index: s.closed.length,
								startsAt: openStartsAt(s),
								item: round.item,
								label: round.label,
								start: round.start,
								// No Clássico o celular agenda a memorização sozinho; nas figuras a cor é segredo até fechar.
								target: s.showMs > 0 ? round.target : null,
								locked: s.players.filter((p) => hasLocked(s, p.id)).map((p) => p.id)
							},
				closed: s.closed.flatMap((_, index) => closedView(s, index)),
				totals: over
					? active(s).map(({ id }) => ({
							id,
							score: s.closed.reduce((sum, c) => sum + (c.scores[id] ?? 0), 0)
						}))
					: null,
				finished: s.finished
			};
		},

		isOver,

		carry: () => null
	};
}
