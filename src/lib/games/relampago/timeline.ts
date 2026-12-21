// Relógio do Relâmpago, no padrão do Paleta: o servidor não tem despertador, então a prova guarda a hora em que
// abre (`openedAt`) e as bordas saem dela. A fase na tela é função pura da visão e da hora do servidor; os
// aparelhos avisam quando o prazo passou.
import {
	ANNOUNCE_MS,
	BLIND_MAX_MS,
	CLOSE_GRACE_MS,
	MASH_MS,
	REACT_WINDOW_MS,
	RESULT_MS
} from './rules.ts';
import type { ProvaKind, RelampagoView } from './types.ts';

/** Margem do aparelho sobre a folga do servidor, para o aviso não chegar cedo demais. */
const CLOSE_MARGIN_MS = 300;
/** Intervalo entre dois `close` da mesma prova enquanto ela não fecha. */
const CLOSE_RETRY_MS = 2000;

export interface ProvaEdges {
	/** Anúncio na tela. */
	openedAt: number;
	/** Começa a prova (fim da contagem). */
	goAt: number;
	/** Sinal verde: a tela fica verde. null nas outras provas. */
	signalAt: number | null;
	/** Fim da prova: depois disso, quem não mandou fica sem resultado. */
	deadline: number;
}

export function provaEdges({
	kind,
	openedAt,
	signalMs
}: {
	kind: ProvaKind;
	openedAt: number;
	signalMs: number;
}): ProvaEdges {
	const goAt = openedAt + ANNOUNCE_MS;
	switch (kind) {
		case 'sinal': {
			const signalAt = goAt + signalMs;
			return { openedAt, goAt, signalAt, deadline: signalAt + REACT_WINDOW_MS };
		}
		case 'cego':
			return { openedAt, goAt, signalAt: null, deadline: goAt + BLIND_MAX_MS };
		case 'metralhadora':
			return { openedAt, goAt, signalAt: null, deadline: goAt + MASH_MS };
	}
}

/** result: a prova anterior na tela; announce: nome e contagem; go: a prova; closing: esperando fechar. */
export type RelampagoPhase = 'result' | 'announce' | 'go' | 'closing' | 'end';

export interface RelampagoPoint {
	phase: RelampagoPhase;
	remainingMs: number;
	/** Duração da fase (para a barra de tempo); null nas fases sem tempo. */
	totalMs: number | null;
}

/** Onde a partida está em `now` (hora do servidor). */
export function phaseAt(view: Pick<RelampagoView, 'phase' | 'prova' | 'last'>, now: number): RelampagoPoint {
	const { prova } = view;
	if (view.phase === 'end' || !prova) return { phase: 'end', remainingMs: 0, totalMs: null };
	const edges = provaEdges(prova);
	if (now < edges.openedAt && view.last) {
		return { phase: 'result', remainingMs: Math.min(RESULT_MS, edges.openedAt - now), totalMs: RESULT_MS };
	}
	if (now < edges.goAt) {
		return { phase: 'announce', remainingMs: Math.min(ANNOUNCE_MS, edges.goAt - now), totalMs: ANNOUNCE_MS };
	}
	if (now < edges.deadline) {
		return { phase: 'go', remainingMs: edges.deadline - now, totalMs: edges.deadline - edges.goAt };
	}
	return { phase: 'closing', remainingMs: 0, totalMs: null };
}

/** O último `close` que este aparelho mandou: de qual prova (partida e número) e quando. */
export interface CloseSent {
	key: string;
	at: number;
}

export const NOTHING_SENT: CloseSent = { key: '', at: -Infinity };

/** Partida e prova: os números das provas se repetem em "Jogar de novo". */
const keyOf = (view: RelampagoView): string => `${view.startedAt}-${view.prova?.index ?? 0}`;

/**
 * Este aparelho tem de mandar `close` em `now`? Quando o prazo passou (com folga), ou quando todos os vivos já
 * mandaram (alguém saiu e a prova não fechou sozinha). Só quem está vivo manda.
 */
export function closeDuty(view: RelampagoView, now: number, sent: CloseSent): boolean {
	const { prova } = view;
	const me = view.players.find((p) => p.id === view.me);
	if (view.phase !== 'playing' || !prova || !me || me.left || me.lives === 0) return false;
	if (now < prova.openedAt) return false;
	const alive = view.players.filter((p) => !p.left && p.lives > 0);
	const due = alive.every((p) => p.sent) || now >= provaEdges(prova).deadline + CLOSE_GRACE_MS + CLOSE_MARGIN_MS;
	const lastAt = sent.key === keyOf(view) ? sent.at : -Infinity;
	return due && now >= lastAt + CLOSE_RETRY_MS;
}

/** O registro depois de mandar `close` em `now`. */
export function recordClose(view: RelampagoView, now: number): CloseSent {
	return { key: keyOf(view), at: now };
}
