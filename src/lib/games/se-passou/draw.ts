import { randomInt, shuffle, type Rng } from '#lib/utils/random.ts';
import type { SePassouQuestion } from './types.ts';

/** O que o sorteio precisa saber de um item (pergunta, frase…). */
export interface DrawItem {
	id: string;
	category: string;
}

/**
 * Memória do sorteio, salva no navegador entre partidas e reloads.
 * Sem import de JSON aqui, para dar pra testar com Node.
 */
export interface SePassouHistory {
	/** Ids das perguntas já mostradas, na ordem em que saíram. A última é a que está na tela. */
	used: string[];
	/** Categorias que ainda faltam no rodízio atual, na ordem em que vão sair. */
	cycle: string[];
}

export function emptyHistory(): SePassouHistory {
	return { used: [], cycle: [] };
}

export interface DrawResult<Q extends DrawItem = SePassouQuestion> {
	question: Q;
	history: SePassouHistory;
	/** true se as perguntas tinham acabado e o histórico recomeçou do zero neste sorteio. */
	restarted: boolean;
}

/** Categorias das perguntas, sem repetir, na ordem em que aparecem. */
function categoriesOf(questions: readonly DrawItem[]): string[] {
	return [...new Set(questions.map((q) => q.category))];
}

/**
 * Sorteia a próxima pergunta em rodízio de categorias: embaralha as categorias,
 * tira uma pergunta nova de cada nessa ordem e reembaralha quando passa por todas,
 * sem repetir categoria na virada. Quando não sobra pergunta nova, recomeça do zero
 * (sem repetir a que está na tela). Não altera `history`: devolve um novo.
 */
export function drawQuestion<Q extends DrawItem>(
	questions: readonly Q[],
	history: SePassouHistory,
	rng: Rng = Math.random
): DrawResult<Q> {
	if (questions.length === 0) throw new Error('Sorteio: nenhuma pergunta para sortear.');
	const byId = new Map(questions.map((q) => [q.id, q]));

	let used = history.used;
	let cycle = history.cycle;
	let restarted = false;
	let available = questions.filter((q) => !used.includes(q.id));

	if (available.length === 0) {
		restarted = true;
		const last = used.at(-1);
		const current = last !== undefined && byId.has(last) ? last : undefined;
		used = current ? [current] : [];
		cycle = [];
		available = questions.filter((q) => q.id !== current);
		if (available.length === 0) available = [...questions];
	}

	const availableCategories = categoriesOf(available);
	cycle = cycle.filter((c) => availableCategories.includes(c));

	if (cycle.length === 0) {
		cycle = shuffle(availableCategories, rng);
		const last = used.at(-1);
		const lastCategory = last !== undefined ? byId.get(last)?.category : undefined;
		if (cycle.length > 1 && cycle[0] === lastCategory) {
			const swap = 1 + randomInt(cycle.length - 1, rng);
			[cycle[0], cycle[swap]] = [cycle[swap] as string, cycle[0] as string];
		}
	}

	const [category, ...rest] = cycle as [string, ...string[]];
	const pool = available.filter((q) => q.category === category);
	const question = pool[randomInt(pool.length, rng)] as Q;

	return { question, history: { used: [...used, question.id], cycle: rest }, restarted };
}
