// Resumo dos votos para a revelação do modo sala. Puro: roda no Node para os testes.
import type { ImpostorSalaPlayer } from './types.ts';

export interface VoteCard {
	id: string;
	name: string;
	left: boolean;
	impostor: boolean;
	/** Nomes de quem votou nesta pessoa, na ordem de entrada. */
	voters: string[];
}

/**
 * Cards de quem recebeu voto (mais votado primeiro, empate na ordem de entrada) e sempre o do impostor,
 * mesmo sem voto. `missing`: quem recebia palavra, não saiu e não votou.
 */
export function summarizeVotes(
	players: readonly (ImpostorSalaPlayer & { out: boolean })[],
	votes: Readonly<Record<string, string>>,
	impostorId: string | null
): { cards: VoteCard[]; missing: string[] } {
	const voters = (id: string) => players.filter((p) => votes[p.id] === id).map((p) => p.name);
	const cards = players
		.map((p) => ({ id: p.id, name: p.name, left: p.left, impostor: p.id === impostorId, voters: voters(p.id) }))
		.filter((card) => card.voters.length > 0 || card.impostor);
	// sort é estável: empate mantém a ordem de entrada.
	cards.sort((x, y) => y.voters.length - x.voters.length);
	const missing = players.filter((p) => !p.out && !p.left && !Object.hasOwn(votes, p.id)).map((p) => p.name);
	return { cards, missing };
}
