// Regras puras do Relâmpago: tempos, faixas válidas de cada prova, quem perde, ordem do resultado e textos.
// Sem JSON nem Svelte: roda no Node (testes), no servidor e no site.
import type { ScoreEntry } from '#lib/types.ts';
import { randomInt, shuffle, type Rng } from '#lib/utils/random.ts';
import type { ProvaKind, RelampagoPlayer } from './types.ts';

export const STARTING_LIVES = 3;
export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 12;

/** Nome, instrução e contagem antes da prova. */
export const ANNOUNCE_MS = 5000;
/** Resultado na tela até a próxima prova. */
export const RESULT_MS = 7000;
/** Depois do prazo, o servidor espera isso pelos resultados em trânsito antes de aceitar `close`. */
export const CLOSE_GRACE_MS = 1500;

/** Sinal verde: o "Espere…" dura entre estes dois. */
export const SIGNAL_MIN_MS = 1500;
export const SIGNAL_MAX_MS = 5000;
/** Sinal verde: tempo para clicar depois do verde. */
export const REACT_WINDOW_MS = 2000;
/** Reflexo mais rápido que isso foi chute: conta como queimou. */
export const MIN_REACTION_MS = 100;

/** Cronômetro cego: o alvo, quanto tempo o relógio aparece e até quando dá para parar. */
export const BLIND_TARGET_MS = 10000;
export const BLIND_VISIBLE_MS = 3000;
export const BLIND_MAX_MS = 20000;

/** Metralhadora: duração e o máximo de cliques que dá para acreditar. */
export const MASH_MS = 5000;
export const MAX_TAPS = 200;

export const PROVA_KINDS: readonly ProvaKind[] = ['sinal', 'cego', 'metralhadora'];

export const PROVAS: Record<ProvaKind, { name: string; emoji: string; instruction: string }> = {
	sinal: {
		name: 'Sinal verde',
		emoji: '🚦',
		instruction: 'Quando ficar verde, clique ou aperte espaço. Antes disso, queimou.'
	},
	cego: {
		name: 'Cronômetro cego',
		emoji: '⏱️',
		instruction: 'Pare em 10,00s. O relógio some depois de 3 segundos: conte de cabeça.'
	},
	metralhadora: {
		name: 'Metralhadora',
		emoji: '👆',
		instruction: 'Clique ou aperte espaço o máximo que conseguir em 5 segundos.'
	}
};

/**
 * O resultado que um aparelho mandou, pronto para guardar: null é queimou (só no sinal verde, onde reflexo rápido
 * demais também vira queimou); undefined é inválido (fora da faixa da prova).
 */
export function cleanValue(kind: ProvaKind, value: number | null): number | null | undefined {
	switch (kind) {
		case 'sinal':
			if (value === null) return null;
			if (!Number.isFinite(value) || value < 0 || value > REACT_WINDOW_MS) return undefined;
			return value < MIN_REACTION_MS ? null : Math.round(value);
		case 'cego':
			if (value === null || !Number.isFinite(value) || value < 0 || value > BLIND_MAX_MS) return undefined;
			return Math.round(value);
		case 'metralhadora':
			return value !== null && Number.isInteger(value) && value >= 0 && value <= MAX_TAPS ? value : undefined;
	}
}

interface Outcome {
	sent: boolean;
	value: number | null;
}

/** Quanto pior, maior. Queimou ou não mandou: infinitamente ruim. */
function badness(kind: ProvaKind, { sent, value }: Outcome): number {
	if (!sent || value === null) return Infinity;
	if (kind === 'sinal') return value;
	return kind === 'cego' ? Math.abs(value - BLIND_TARGET_MS) : -value;
}

/**
 * Quem perde copinho: os piores (empatados perdem juntos). Se todos empatam no pior, ninguém perde (vale para
 * "todo mundo queimou" e para o 1x1 empatado).
 */
export function provaLosers(kind: ProvaKind, entries: readonly (Outcome & { id: string })[]): string[] {
	if (entries.length === 0) return [];
	const scores = entries.map((e) => badness(kind, e));
	const worst = Math.max(...scores);
	const losers = entries.filter((_, i) => scores[i] === worst).map((e) => e.id);
	return losers.length === entries.length ? [] : losers;
}

/** Do melhor para o pior; quem não fez fica no fim. Empate mantém a ordem. */
export function sortEntries<E extends Outcome>(kind: ProvaKind, entries: readonly E[]): E[] {
	return [...entries].sort((a, b) => {
		const [x, y] = [badness(kind, a), badness(kind, b)];
		return x === y ? 0 : x < y ? -1 : 1;
	});
}

/** Próxima prova do rodízio: as três em ordem sorteada antes de repetir, nunca a mesma duas vezes seguidas. */
export function drawProva(
	bag: readonly ProvaKind[],
	last: ProvaKind | null,
	rng: Rng
): { kind: ProvaKind; bag: ProvaKind[] } {
	let next = [...bag];
	if (next.length === 0) {
		next = shuffle(PROVA_KINDS, rng);
		if (next[0] === last) {
			const swap = 1 + randomInt(next.length - 1, rng);
			[next[0], next[swap]] = [next[swap]!, next[0]!];
		}
	}
	const [kind, ...rest] = next as [ProvaKind, ...ProvaKind[]];
	return { kind, bag: rest };
}

/** Linhas do placar final: vivos na frente (mais copinhos, melhor), depois quem saiu mais tarde. */
export function scoreEntries(players: readonly RelampagoPlayer[]): ScoreEntry[] {
	return players.map((p) => ({
		name: p.name,
		score: p.eliminatedRound === null ? 1000 + p.lives : p.eliminatedRound
	}));
}

const seconds = (ms: number, digits: number) => `${(ms / 1000).toFixed(digits).replace('.', ',')}s`;

/** O resultado como aparece na tela: "0,231s", "queimou", "9,87s", "37 cliques"… */
export function formatResult(kind: ProvaKind, { sent, value }: Outcome): string {
	switch (kind) {
		case 'sinal':
			if (!sent) return 'não clicou';
			return value === null ? 'queimou' : seconds(value, 3);
		case 'cego':
			return !sent || value === null ? 'não parou' : seconds(value, 2);
		case 'metralhadora':
			if (!sent || value === null) return 'não clicou';
			return value === 1 ? '1 clique' : `${value} cliques`;
	}
}
