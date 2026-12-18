// Contrato de um jogo de sala. A sala (room.ts) cuida de entrada, anfitrião, presença e jogar de novo;
// o módulo cuida só da partida. Funções puras: tempo e sorteio entram por ModuleCtx.
import type { Rng } from '#lib/utils/random.ts';
import type { RoomGameId } from './protocol.ts';

export interface ModuleCtx {
	rng: Rng;
	now: number;
}

/** Quem age ou quem vê: id do lugar na sala e se é o anfitrião. */
export interface Viewer {
	id: string;
	isHost: boolean;
}

export type ActResult<S> = { ok: true; state: S } | { ok: false; reason: string };

export interface GameModule<State, Action, View, Carry, Settings> {
	id: RoomGameId;
	minPlayers: number;
	maxPlayers: number;
	/** Escolhas padrão da partida (modo, tempos…) e validação das que vêm da rede. */
	defaultSettings(): Settings;
	parseSettings(raw: unknown): Settings | null;
	/** Valida o que o anfitrião manda para começar o `carry` da sala (ex.: histórico salvo no celular). */
	parseCarry(raw: unknown): Carry | null;
	/** Valida a forma de uma ação vinda da rede (o cliente pode mandar qualquer coisa). */
	parseAction(raw: unknown): Action | null;
	/** Estado inicial da partida. `carry` vem da partida anterior na mesma sala. */
	start(
		players: { id: string; name: string }[],
		settings: Settings,
		ctx: ModuleCtx & { carry: Carry | undefined }
	): State;
	/** Aplica uma ação. Ação inválida devolve um motivo curto e não muda nada. */
	act(state: State, by: Viewer, action: Action, ctx: ModuleCtx): ActResult<State>;
	/** Desistência: tocou em "Sair" ou foi tirado da sala pelo anfitrião durante a partida. */
	leave(state: State, playerId: string): State;
	/** Encerrar agora (anfitrião): fecha a partida no estado atual, com placar. */
	finish(state: State): State;
	/** O que esta pessoa pode ver. É aqui que segredos ficam de fora. */
	view(state: State, viewer: Viewer): View;
	isOver(state: State): boolean;
	/** O que levar para a próxima partida na mesma sala. */
	carry(state: State): Carry;
}

/** Módulo de qualquer jogo, para o registro do servidor e as regras da sala (que guardam estados como unknown). */
export type AnyGameModule = GameModule<any, any, any, any, any>;
