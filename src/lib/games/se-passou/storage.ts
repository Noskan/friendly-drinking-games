import type { SePassouHistory } from './draw.ts';
import type { SePassouPhase, SePassouPlayer } from './types.ts';

/**
 * Formato salvo no navegador: histórico de perguntas (localStorage, sobrevive entre dias)
 * e partida em andamento (sessionStorage, sobrevive a reload na mesma aba).
 * Sem import de JSON aqui, para dar pra testar com Node.
 */

export const HISTORY_KEY = 'rodada:se-passou:history';
export const MATCH_KEY = 'rodada:se-passou:match';

/** Versão do formato salvo. Formato diferente é ignorado (vira histórico vazio / sem partida). */
const VERSION = 1;

/** O mínimo de Storage que o jogo usa. */
export type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/**
 * Como chegar no storage. É uma função porque o próprio acesso a `window.localStorage`
 * lança SecurityError quando o navegador bloqueia dados do site: chamamos dentro do try.
 */
export type StorageGetter = () => KeyValueStorage | undefined;

/** Lê uma chave. Sem storage ou com erro (modo privado, bloqueio), devolve null. */
export function readItem(getStorage: StorageGetter, key: string): string | null {
	try {
		return getStorage()?.getItem(key) ?? null;
	} catch {
		return null;
	}
}

/** Grava uma chave. Se o navegador recusar (cota, modo privado), segue só em memória. */
export function writeItem(getStorage: StorageGetter, key: string, value: string): void {
	try {
		getStorage()?.setItem(key, value);
	} catch {
		// Sem onde salvar: vale só até o próximo reload.
	}
}

export function removeItem(getStorage: StorageGetter, key: string): void {
	try {
		getStorage()?.removeItem(key);
	} catch {
		// Nada a fazer.
	}
}

function parseJson(raw: string | null): unknown {
	if (raw === null) return undefined;
	try {
		return JSON.parse(raw);
	} catch {
		return undefined;
	}
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonNegativeInt(value: unknown): value is number {
	return Number.isInteger(value) && (value as number) >= 0;
}

/**
 * Histórico salvo. Qualquer problema vira histórico vazio. Ids que não existem mais
 * (pergunta removida num deploy) e repetidos saem de `used`.
 */
export function parseHistory(raw: string | null, questionIds: ReadonlySet<string>): SePassouHistory {
	const data = parseJson(raw);
	if (!isRecord(data) || data.v !== VERSION) return { used: [], cycle: [] };
	if (!Array.isArray(data.used) || !Array.isArray(data.cycle)) return { used: [], cycle: [] };
	const used = [
		...new Set(data.used.filter((id): id is string => typeof id === 'string' && questionIds.has(id)))
	];
	const cycle = data.cycle.filter((c): c is string => typeof c === 'string');
	return { used, cycle };
}

export function serializeHistory(history: SePassouHistory): string {
	return JSON.stringify({ v: VERSION, used: history.used, cycle: history.cycle });
}

/** Partida em andamento (ou no placar final), como fica salva. */
export interface SavedMatch {
	phase: Exclude<SePassouPhase, 'setup'>;
	players: SePassouPlayer[];
	round: number;
	/** Id da pergunta na tela. */
	questionId: string;
	/** Quem perdeu vida na última confirmação. */
	lastLoserName: string | null;
}

const SAVED_PHASES: readonly string[] = ['question', 'revealed', 'result', 'end'];

function parsePlayer(value: unknown, maxLives: number): SePassouPlayer | null {
	if (!isRecord(value)) return null;
	const { name, lives, eliminatedRound } = value;
	if (typeof name !== 'string' || name.trim() === '') return null;
	if (!isNonNegativeInt(lives) || lives > maxLives) return null;
	if (eliminatedRound !== null && !(isNonNegativeInt(eliminatedRound) && eliminatedRound >= 1)) {
		return null;
	}
	return { name, lives, eliminatedRound };
}

/** Partida salva. Qualquer coisa fora do formato vira null (o jogo volta para o setup). */
export function parseMatch(raw: string | null, maxLives: number): SavedMatch | null {
	const data = parseJson(raw);
	if (!isRecord(data) || data.v !== VERSION) return null;
	const { phase, round, questionId, lastLoserName } = data;
	if (typeof phase !== 'string' || !SAVED_PHASES.includes(phase)) return null;
	if (!isNonNegativeInt(round) || round < 1) return null;
	if (typeof questionId !== 'string' || questionId === '') return null;
	if (!Array.isArray(data.players) || data.players.length < 2) return null;

	const players: SePassouPlayer[] = [];
	for (const value of data.players) {
		const player = parsePlayer(value, maxLives);
		if (!player || players.some((p) => p.name === player.name)) return null;
		players.push(player);
	}

	if (lastLoserName !== null && !players.some((p) => p.name === lastLoserName)) return null;

	return {
		phase: phase as SavedMatch['phase'],
		players,
		round,
		questionId,
		lastLoserName: lastLoserName as string | null
	};
}

export function serializeMatch(match: SavedMatch): string {
	return JSON.stringify({ v: VERSION, ...match });
}
