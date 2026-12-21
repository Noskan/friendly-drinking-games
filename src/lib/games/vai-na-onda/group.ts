// Agrupamento do Vai na onda: quais respostas contam como a mesma. Perdoa acento, maiúscula, pontuação, artigo,
// plural e erro pequeno de digitação em palavra comprida. O que escapa (sinônimo, "água" e "garrafa de água"), a
// anfitriã junta na revelação. Puro: roda no servidor e nos testes.
import { editDistance, normalizeText } from '#lib/utils/text.ts';

const ARTICLES: ReadonlySet<string> = new Set(['o', 'a', 'os', 'as', 'um', 'uma', 'uns', 'umas']);

/** Chave de comparação: normalizada, sem artigo (se sobrar palavra) e sem o "s" final das palavras compridas. */
export function answerKey(text: string): string {
	const words = normalizeText(text).split(' ').filter(Boolean);
	const kept = words.filter((w) => !ARTICLES.has(w));
	return (kept.length > 0 ? kept : words).map((w) => (w.length > 3 ? w.replace(/s$/, '') : w)).join(' ');
}

/** Letras de diferença perdoadas entre chaves cuja menor tem `length` letras: palavra curta bate certinho. */
function tolerance(length: number): number {
	if (length >= 12) return 2;
	return length >= 6 ? 1 : 0;
}

function sameKey(a: string, b: string): boolean {
	if (a === b) return true;
	const limit = tolerance(Math.min(a.length, b.length));
	return limit > 0 && Math.abs(a.length - b.length) <= limit && editDistance(a, b) <= limit;
}

/** As duas respostas contam como a mesma? */
export function sameAnswer(a: string, b: string): boolean {
	return sameKey(answerKey(a), answerKey(b));
}

/**
 * Grupo de cada resposta (id da pessoa → id do grupo). Transitivo: se A é igual a B e B a C, os três ficam juntos.
 * O id do grupo é `g-<id de quem chegou primeiro nele>`; `answers` vem na ordem de chegada.
 */
export function groupAnswers(answers: readonly { id: string; text: string }[]): Record<string, string> {
	const keys = answers.map((a) => answerKey(a.text));
	// Union-find pelo índice; a raiz é sempre o menor índice (quem chegou primeiro).
	const parent = answers.map((_, i) => i);
	const root = (i: number): number => (parent[i] === i ? i : (parent[i] = root(parent[i]!)));
	for (let i = 0; i < answers.length; i++) {
		for (let j = 0; j < i; j++) {
			if (!sameKey(keys[i]!, keys[j]!)) continue;
			const [ri, rj] = [root(i), root(j)];
			if (ri !== rj) parent[Math.max(ri, rj)] = Math.min(ri, rj);
		}
	}
	return Object.fromEntries(answers.map((a, i) => [a.id, `g-${answers[root(i)]!.id}`]));
}

/** O texto mais repetido de uma lista, pela chave `keyOf`; empate fica com o que apareceu primeiro. */
function mostCommon(texts: readonly string[], keyOf: (text: string) => string): string[] {
	const counts = new Map<string, number>();
	for (const text of texts) counts.set(keyOf(text), (counts.get(keyOf(text)) ?? 0) + 1);
	const best = Math.max(...counts.values());
	const key = texts.map(keyOf).find((k) => counts.get(k) === best);
	return texts.filter((text) => keyOf(text) === key);
}

/** Rótulo do grupo: a forma mais escrita (pela chave) e, dentro dela, o texto exato mais escrito. */
export function groupLabel(texts: readonly string[]): string {
	return mostCommon(mostCommon(texts, answerKey), (text) => text)[0] ?? '';
}
