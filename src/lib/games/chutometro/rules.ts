// Regras puras do Chutômetro: quem perde vida, leitura do chute e posições na régua.
// Sem JSON nem Svelte: roda no Node (testes), no servidor e no site.
import type { ScoreEntry } from '#lib/types.ts';
import { formatNumber } from '#lib/utils/format.ts';
import type { ChutometroPlayer, RoundEntry, RoundResult } from './types.ts';

export const STARTING_LIVES = 3;

/** Maior chute aceito (em módulo). Acima disso o número perde precisão nos centésimos. */
const MAX_GUESS = 1e12;

/** Valor em centésimos inteiros: chutes e respostas têm no máximo 2 casas, e 0.1 + 0.2 não pode decidir a rodada. */
export function toCents(value: number): number {
	return Math.round(value * 100);
}

const PLAIN = /^-?\d+(,\d{1,2})?$/;
const GROUPED = /^-?\d{1,3}(\.\d{3})+(,\d{1,2})?$/;

/**
 * Lê o chute digitado em pt-BR: vírgula é decimal (até 2 casas) e ponto só como separador de milhar
 * ("8.849" = 8849). "13.29" é recusado: a pessoa vê a dica e corrige, em vez de mandar 1329 sem querer.
 */
export function parseGuess(input: string): number | null {
	const text = input.trim();
	if (!PLAIN.test(text) && !GROUPED.test(text)) return null;
	const value = Number(text.replaceAll('.', '').replace(',', '.'));
	return Number.isFinite(value) && Math.abs(value) < MAX_GUESS ? value : null;
}

/** Distância em centésimos; quem não chutou fica infinitamente longe. */
function distanceCents(guess: number | undefined, answer: number): number {
	return guess === undefined ? Infinity : Math.abs(toCents(guess) - toCents(answer));
}

/**
 * Quem perde vida: os vivos mais longe da resposta (empatados perdem juntos). Se todos os vivos
 * empatam como mais longe, ninguém perde (vale para o 1x1 e para "ninguém chutou").
 */
export function roundLosers(
	aliveIds: readonly string[],
	guesses: Readonly<Record<string, number>>,
	answer: number
): string[] {
	if (aliveIds.length === 0) return [];
	const distances = aliveIds.map((id) => distanceCents(guesses[id], answer));
	const worst = Math.max(...distances);
	const losers = aliveIds.filter((_, i) => distances[i] === worst);
	return losers.length === aliveIds.length ? [] : losers;
}

export function buildRoundResult(
	alive: readonly ChutometroPlayer[],
	guesses: Readonly<Record<string, number>>,
	answer: number
): RoundResult {
	const losers = roundLosers(
		alive.map((p) => p.id),
		guesses,
		answer
	);
	const entries: RoundEntry[] = alive.map((p) => {
		const guess = guesses[p.id];
		return {
			id: p.id,
			name: p.name,
			guess: guess ?? null,
			distance: guess === undefined ? null : distanceCents(guess, answer) / 100,
			lostLife: losers.includes(p.id)
		};
	});
	entries.sort((a, b) => (a.distance ?? Infinity) - (b.distance ?? Infinity));
	return { answer, entries, losers };
}

/** Posição (0–100) de um valor na régua, cuja faixa vai do menor ao maior entre os chutes e a resposta. */
export function rulerPercent(values: readonly number[], answer: number): (value: number) => number {
	const min = Math.min(answer, ...values);
	const max = Math.max(answer, ...values);
	const width = max - min;
	return (value) => (width === 0 ? 50 : ((value - min) / width) * 100);
}

/** "384.400 km", "13,29", "1888 anos". */
export function formatValue(value: number, unit?: string): string {
	const text = formatNumber(value);
	return unit ? `${text} ${unit}` : text;
}

/** Linhas do placar final: vivos na frente (mais vidas, melhor), depois quem saiu mais tarde. */
export function scoreEntries(players: readonly ChutometroPlayer[]): ScoreEntry[] {
	return players.map((p) => ({
		name: p.name,
		score: p.eliminatedRound === null ? 1000 + p.lives : p.eliminatedRound
	}));
}
