// Módulo de mentira para testar as regras da sala sem depender de um jogo de verdade.
import type { GameModule, Viewer } from '#lib/sala/module.ts';

export interface FakeState {
	players: string[];
	left: string[];
	over: boolean;
	carryIn: unknown;
	settings: unknown;
}
export type FakeAction = { type: 'end' };
export interface FakeView {
	players: string[];
	viewer: Viewer;
}
export interface FakeCarry {
	played: number;
}
export interface FakeSettings {
	n: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export const fakeModule: GameModule<FakeState, FakeAction, FakeView, FakeCarry, FakeSettings> = {
	id: 'chutometro',
	minPlayers: 2,
	maxPlayers: 12,
	defaultSettings: () => ({ n: 0 }),
	parseSettings: (raw) => (isRecord(raw) && typeof raw.n === 'number' ? { n: raw.n } : null),
	parseCarry: (raw) => (isRecord(raw) && typeof raw.played === 'number' ? { played: raw.played } : null),
	parseAction: (raw) => (isRecord(raw) && raw.type === 'end' ? { type: 'end' } : null),
	start: (players, settings, ctx) => ({
		players: players.map((p) => p.id),
		left: [],
		over: false,
		// null e não undefined: o estado da sala vai e volta do storage como JSON.
		carryIn: ctx.carry ?? null,
		settings
	}),
	act: (state, by) => (by.isHost ? { ok: true, state: { ...state, over: true } } : { ok: false, reason: 'só anfitrião' }),
	leave: (state, id) => ({ ...state, left: [...state.left, id] }),
	finish: (state) => ({ ...state, over: true }),
	view: (state, viewer) => ({ players: state.players, viewer }),
	isOver: (state) => state.over,
	carry: (state) => ({ played: state.players.length })
};

export const otherFakeModule: GameModule<FakeState, FakeAction, FakeView, FakeCarry, FakeSettings> = {
	...fakeModule,
	id: 'cao',
	minPlayers: 3,
	defaultSettings: () => ({ n: 99 })
};
