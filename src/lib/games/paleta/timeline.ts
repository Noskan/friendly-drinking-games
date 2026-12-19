// Relógio do Paleta. Sozinho: contagem e memorização têm tempo, ajuste e resultado esperam o jogador.
// Sala: os horários vêm na hora do servidor e a fase é função pura dela; um celular que perde alguns segundos
// (tela apagada, aba em segundo plano) cai de volta na fase certa, junto com o grupo.
import type { ModeTimings, PaletaSalaView, RoundPhase } from './types.ts';

/** Fases de uma rodada do jogo sozinho com a duração de cada uma (`null` = espera o jogador). */
export function phaseSequence(t: ModeTimings): { phase: RoundPhase; ms: number | null }[] {
	const sequence: { phase: RoundPhase; ms: number | null }[] = [{ phase: 'count', ms: t.countMs }];
	if (t.showMs > 0) sequence.push({ phase: 'show', ms: t.showMs });
	sequence.push({ phase: 'adjust', ms: null }, { phase: 'result', ms: null });
	return sequence;
}

/** Segundos com uma casa, arredondados para cima, com vírgula: 9900 → "9,9". Sem o "s". */
export function formatSeconds(ms: number): string {
	return (Math.ceil(ms / 100) / 10).toFixed(1).replace('.', ',');
}

/** Texto da contagem: "Prepare-se" no primeiro segundo, depois "3", "2", "1". */
export function countdownLabel(remainingMs: number): string {
	if (remainingMs > 3000) return 'Prepare-se';
	return String(Math.max(1, Math.ceil(remainingMs / 1000)));
}

// Sala

/** Contagem "Prepare-se, 3, 2, 1". */
export const SALA_COUNT_MS = 4000;
/** Depois do prazo, o servidor espera isso pelos palpites automáticos em trânsito antes de aceitar `close`. */
export const CLOSE_GRACE_MS = 1500;
/** Tolerância de relógio: `lock` aceito até isso antes do começo do pintar. */
export const LOCK_EARLY_MS = 1000;
/** Margem do celular sobre as esperas do servidor, para o aviso não chegar cedo demais. */
const CLOSE_MARGIN_MS = 300;
/** Intervalo entre dois `close` da mesma rodada enquanto ela não fecha. */
const CLOSE_RETRY_MS = 2000;
/** Rodada na mão: depois disso outro jogador também pode passar (o anfitrião pode ter caído). */
export const HOST_AWAY_MS = 30000;

/** Tempos que o anfitrião escolhe, em ms. */
export const SHOW_MS = { min: 1000, max: 10000, default: 5000 } as const;
export const ADJUST_MS = { min: 3000, max: 30000, default: 10000 } as const;
export const RESULT_MS = { min: 3000, max: 30000, default: 8000 } as const;
export const TIME_STEP_MS = 1000;

export interface RoundSchedule {
	startsAt: number;
	showAt: number;
	adjustAt: number;
	/** Fim do pintar. */
	deadline: number;
}

/** Bordas de uma rodada da sala que começa em `startsAt`. `showMs = 0`: sem memorização. */
export function roundSchedule(startsAt: number, showMs: number, adjustMs: number): RoundSchedule {
	const showAt = startsAt + SALA_COUNT_MS;
	const adjustAt = showAt + showMs;
	return { startsAt, showAt, adjustAt, deadline: adjustAt + adjustMs };
}

export type SalaPhase = 'count' | 'show' | 'adjust' | 'revealing' | 'result' | 'summary';

export interface SalaPoint {
	phase: SalaPhase;
	round: number;
	remainingMs: number;
	/** Duração da fase (para a barra de tempo); null nas fases sem tempo. */
	totalMs: number | null;
}

/** Onde a partida da sala está em `now` (hora do servidor). */
export function salaPhaseAt(view: PaletaSalaView, now: number): SalaPoint {
	const last = view.closed.at(-1);
	// Encerrada com o resultado esperando: não há mais o que passar, vai para o placar.
	const nextAt = last?.nextAt ?? null;
	if (last && (nextAt === null ? view.totals === null : now < nextAt)) {
		const timed = nextAt !== null && !view.manual;
		return {
			phase: 'result',
			round: last.index,
			remainingMs: timed ? Math.min(view.resultMs, nextAt - now) : 0,
			totalMs: timed ? view.resultMs : null
		};
	}
	const open = view.open;
	if (!open) return { phase: 'summary', round: view.closed.length, remainingMs: 0, totalMs: null };

	const s = roundSchedule(open.startsAt, view.showMs, view.adjustMs);
	const round = open.index;
	if (now < s.showAt) {
		return { phase: 'count', round, remainingMs: Math.min(SALA_COUNT_MS, s.showAt - now), totalMs: SALA_COUNT_MS };
	}
	if (now < s.adjustAt) return { phase: 'show', round, remainingMs: s.adjustAt - now, totalMs: view.showMs };
	if (now < s.deadline) return { phase: 'adjust', round, remainingMs: s.deadline - now, totalMs: view.adjustMs };
	return { phase: 'revealing', round, remainingMs: 0, totalMs: null };
}

/**
 * Este celular pode passar o resultado na tela? O anfitrião, quando quiser. Outro jogador, só se o anfitrião
 * estiver sem conexão e depois da espera (o servidor confere a espera, mas não sabe quem está conectado).
 */
export function canPassRound(
	view: PaletaSalaView,
	now: number,
	{ isHost, hostConnected }: { isHost: boolean; hostConnected: boolean }
): boolean {
	const last = view.closed.at(-1);
	if (!last || last.nextAt !== null || view.me === null) return false;
	return isHost || (!hostConnected && now >= last.closedAt + HOST_AWAY_MS + CLOSE_MARGIN_MS);
}

/** O que este celular já mandou sozinho: palpite automático e `close` (com a hora do último). */
export interface SalaSent {
	/** `startedAt` da partida: o que saiu numa não conta na seguinte, que repete os números das rodadas. */
	match: number;
	lockRound: number;
	closeRound: number;
	closeAt: number;
}

export const NOTHING_SENT: SalaSent = { match: -1, lockRound: -1, closeRound: -1, closeAt: -Infinity };

export type SalaDuty = { type: 'lock'; round: number } | { type: 'close'; round: number };

const sentIn = (view: PaletaSalaView, sent: SalaSent): SalaSent =>
	sent.match === view.startedAt ? sent : { ...NOTHING_SENT, match: view.startedAt };

/**
 * O que este celular tem de mandar sozinho em `now`: o palpite no fim do pintar, e o `close` quando todos
 * os que restam travaram ou o prazo (com folga) passou. Só quem joga a rodada aberta manda.
 */
export function salaDuty(view: PaletaSalaView, now: number, sentBefore: SalaSent): SalaDuty | null {
	const sent = sentIn(view, sentBefore);
	const open = view.open;
	const me = view.players.find((p) => p.id === view.me);
	if (!open || !me || me.left) return null;
	const round = open.index;
	const { deadline } = roundSchedule(open.startsAt, view.showMs, view.adjustMs);
	const iLocked = open.locked.includes(me.id);

	if (!iLocked && now >= deadline && sent.lockRound !== round) return { type: 'lock', round };

	const everyoneLocked = view.players.every((p) => p.left || open.locked.includes(p.id));
	const due = everyoneLocked || now >= deadline + CLOSE_GRACE_MS + CLOSE_MARGIN_MS;
	const canSend = sent.closeRound !== round || now >= sent.closeAt + CLOSE_RETRY_MS;
	if (due && canSend) return { type: 'close', round };
	return null;
}

/** O registro depois de mandar `duty` em `now`. */
export function recordSent(view: PaletaSalaView, now: number, sent: SalaSent, duty: SalaDuty): SalaSent {
	const base = sentIn(view, sent);
	return duty.type === 'lock'
		? { ...base, lockRound: duty.round }
		: { ...base, closeRound: duty.round, closeAt: now };
}
