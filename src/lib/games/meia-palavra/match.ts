// Correção do Meia palavra: comparação aproximada entre o que a pessoa digitou e as respostas da frase.
// Puro, roda no servidor e nos testes. Quando erra, é por rigor: o anfitrião pode aceitar na revelação.
import { normalizeText } from '#lib/utils/text.ts';
import type { MeiaPalavraPhrase } from './types.ts';

const ARTICLES: ReadonlySet<string> = new Set(['o', 'a', 'os', 'as', 'um', 'uma', 'uns', 'umas']);

/** Forma falada (já sem acento) → forma escrita. */
const SPOKEN: ReadonlyMap<string, string> = new Map([
	['pra', 'para'],
	['pro', 'para'],
	['pras', 'para'],
	['pros', 'para'],
	['ta', 'esta'],
	['to', 'estou'],
	['ce', 'voce']
]);

const wordsOf = (text: string): string[] => normalizeText(text).split(' ').filter(Boolean);

/** Texto pronto para comparar: sem artigos (se sobrar palavra) e com as formas faladas igualadas. */
function core(words: readonly string[]): string {
	const kept = words.filter((w) => !ARTICLES.has(w));
	return (kept.length > 0 ? kept : words).map((w) => SPOKEN.get(w) ?? w).join(' ');
}

/** Quantas letras erradas uma resposta de `length` letras (com espaços) perdoa. */
function tolerance(length: number): number {
	return length <= 4 ? 0 : Math.min(3, Math.max(1, Math.floor(length / 6)));
}

/** Letras a trocar, pôr, tirar ou inverter (duas vizinhas) para ir de `a` a `b`. */
function distance(a: string, b: string): number {
	let beforeLast: number[] = [];
	let last = Array.from({ length: b.length + 1 }, (_, j) => j);
	for (let i = 1; i <= a.length; i++) {
		const row = [i];
		for (let j = 1; j <= b.length; j++) {
			const swap = last[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1);
			let best = Math.min(last[j]! + 1, row[j - 1]! + 1, swap);
			if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
				best = Math.min(best, beforeLast[j - 2]! + 1);
			}
			row.push(best);
		}
		beforeLast = last;
		last = row;
	}
	return last[b.length]!;
}

/** O digitado e, se a pessoa repetiu o começo da frase (inteiro ou as últimas palavras), o que vem depois. */
function readings(typed: readonly string[], start: readonly string[]): string[] {
	const options = [core(typed)];
	for (let k = 1; k <= start.length && k < typed.length; k++) {
		const tail = start.slice(-k);
		if (tail.every((word, i) => word === typed[i])) options.push(core(typed.slice(k)));
	}
	return options;
}

/** A resposta digitada vale para a frase? */
export function matchesAnswer(
	typed: string,
	phrase: Pick<MeiaPalavraPhrase, 'start' | 'answer' | 'accept'>
): boolean {
	const typedWords = wordsOf(typed);
	if (typedWords.length === 0) return false;
	const options = readings(typedWords, wordsOf(phrase.start));
	return [phrase.answer, ...(phrase.accept ?? [])].some((answer) => {
		const target = core(wordsOf(answer));
		if (target === '') return false;
		const limit = tolerance(target.length);
		return options.some(
			(option) => Math.abs(option.length - target.length) <= limit && distance(option, target) <= limit
		);
	});
}
