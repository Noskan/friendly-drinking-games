// Relógio do Meia palavra, no padrão do Paleta: o servidor não tem despertador, então o estado guarda a hora
// em que a frase apareceu, e os celulares calculam o prazo pela hora do servidor e avisam quando ele passa.
// O Vai na onda usa o mesmo relógio: as funções aceitam qualquer visão com a forma de `WritingRoundView`.

/** O que o relógio precisa da visão de uma rodada de escrita (Meia palavra, Vai na onda). */
export interface WritingRoundView {
	phase: string;
	startedAt: number;
	turn: number;
	openedAt: number;
	answerMs: number;
	revealedAt: number | null;
	me: string | null;
	players: readonly { id: string; left: boolean; sent: boolean }[];
}

/** Depois do prazo, o servidor espera isso pelas respostas automáticas em trânsito antes de aceitar `close`. */
export const CLOSE_GRACE_MS = 1500;
/** Revelação parada por isso: outro jogador também pode passar (o anfitrião pode ter caído). */
export const HOST_AWAY_MS = 30000;
/** Margem do celular sobre as esperas do servidor, para o aviso não chegar cedo demais. */
const MARGIN_MS = 300;
/** Intervalo entre dois `close` da mesma frase enquanto ela não fecha. */
const CLOSE_RETRY_MS = 2000;

/** Fim do tempo de escrever, na hora do servidor. */
export function deadlineOf({ openedAt, answerMs }: { openedAt: number; answerMs: number }): number {
	return openedAt + answerMs;
}

export function remainingMs(view: WritingRoundView, now: number): number {
	return Math.min(view.answerMs, Math.max(0, deadlineOf(view) - now));
}

/** O que este celular já mandou sozinho para a frase na tela. */
export interface AnswerSent {
	/** Partida e frase: os números das frases se repetem em "Jogar de novo". */
	key: string;
	answered: boolean;
	closeAt: number;
}

export const NOTHING_SENT: AnswerSent = { key: '', answered: false, closeAt: -Infinity };

export type AnswerDuty = { type: 'answer' } | { type: 'close' };

const keyOf = (view: WritingRoundView): string => `${view.startedAt}-${view.turn}`;

const sentFor = (view: WritingRoundView, sent: AnswerSent): AnswerSent =>
	sent.key === keyOf(view) ? sent : { ...NOTHING_SENT, key: keyOf(view) };

/**
 * O que este celular tem de mandar sozinho em `now`: o rascunho no fim do tempo, e o `close` quando todos os
 * que restam enviaram ou o prazo (com folga) passou. Só quem joga manda.
 */
export function answerDuty(
	view: WritingRoundView,
	now: number,
	hasDraft: boolean,
	sentBefore: AnswerSent
): AnswerDuty | null {
	const me = view.players.find((p) => p.id === view.me);
	if (view.phase !== 'writing' || !me || me.left) return null;
	const sent = sentFor(view, sentBefore);
	const deadline = deadlineOf(view);

	const inTime = now >= deadline && now <= deadline + CLOSE_GRACE_MS;
	if (hasDraft && !me.sent && !sent.answered && inTime) return { type: 'answer' };

	const everyoneSent = view.players.every((p) => p.left || p.sent);
	const due = everyoneSent || now >= deadline + CLOSE_GRACE_MS + MARGIN_MS;
	return due && now >= sent.closeAt + CLOSE_RETRY_MS ? { type: 'close' } : null;
}

/** O registro depois de mandar `duty` em `now`. */
export function recordSent(view: WritingRoundView, now: number, sent: AnswerSent, duty: AnswerDuty): AnswerSent {
	const base = sentFor(view, sent);
	return duty.type === 'answer' ? { ...base, answered: true } : { ...base, closeAt: now };
}

/**
 * Este celular pode passar para a próxima frase? O anfitrião, quando quiser. Outro jogador, só se o anfitrião
 * estiver sem conexão e depois da espera (o servidor confere a espera, mas não sabe quem está conectado).
 */
export function canPass(
	view: WritingRoundView,
	now: number,
	{ isHost, hostConnected }: { isHost: boolean; hostConnected: boolean }
): boolean {
	if (view.phase !== 'revealed' || view.revealedAt === null || view.me === null) return false;
	return isHost || (!hostConnected && now >= view.revealedAt + HOST_AWAY_MS + MARGIN_MS);
}
