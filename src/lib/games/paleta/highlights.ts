// Destaques do resumo: a melhor e a pior nota de uma rodada (na sala, entre todo mundo).
import type { Rgb8 } from './types.ts';

/**
 * A maior e a menor nota da lista. Empate: a melhor é a primeira e a pior é a última, então com notas
 * iguais as duas nunca são a mesma. Com menos de duas notas não há o que destacar (null).
 */
export function bestAndWorst<T extends { score: number }>(entries: readonly T[]): { best: T; worst: T } | null {
	const [first] = entries;
	if (first === undefined || entries.length < 2) return null;
	let best = first;
	let worst = first;
	for (const entry of entries) {
		if (entry.score > best.score) best = entry;
		if (entry.score <= worst.score) worst = entry;
	}
	return { best, worst };
}

/** Uma linha do card de destaques. `name` só na sala (no modo sozinho a nota é sempre sua). */
export interface Highlight {
	/** Índice da rodada (0 = primeira). */
	round: number;
	name: string | null;
	score: number;
	target: Rgb8;
	guess: Rgb8;
	item: unknown;
	/** Nome da figura, fora do modo clássico. */
	label: string | null;
}
