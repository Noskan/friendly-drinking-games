// Prévia do Chutômetro na home: os chutes aparecem juntos na régua, depois a resposta, e quem ficou mais
// longe perde vida (não o maior chute). Conteúdo fixo, tirado do data.json do Se passou
// (tests/previews/chutometro.test.ts confere, inclusive o perdedor pelas regras). Puro, roda no Node.
import { defineScript } from '#lib/utils/scene.ts';

export const CHUTOMETRO_PREVIEW = {
	question: 'Quantos anos durou a Guerra dos Cem Anos?',
	answer: 116,
	/** Pontas da régua. */
	min: 94,
	max: 126,
	guesses: [
		{ name: 'Ana', value: 100 },
		{ name: 'Bia', value: 112 },
		{ name: 'Caio', value: 120 }
	],
	/** Índice do chute mais longe da resposta. */
	loser: 0
} as const;

export interface ChutometroPreviewScene {
	/** Chutes na régua. */
	guesses: boolean;
	/** Marca da resposta à mostra. */
	answer: boolean;
	/** Distância do mais longe em laranja, com o selo "−1 vida". */
	loser: boolean;
	/** Conteúdo apagado (troca de volta). */
	hidden: boolean;
}

const scene = (
	guesses: boolean,
	answer: boolean,
	loser: boolean,
	hidden: boolean
): ChutometroPreviewScene => ({ guesses, answer, loser, hidden });

export const chutometroPreviewScript = defineScript<ChutometroPreviewScene>({
	cycle: 5400,
	cues: [
		{ at: 0, state: scene(false, false, false, true) },
		{ at: 250, state: scene(false, false, false, false) },
		{ at: 700, state: scene(true, false, false, false) },
		{ at: 1700, state: scene(true, true, false, false) },
		{ at: 2500, state: scene(true, true, true, false) },
		{ at: 5000, state: scene(true, true, true, true) }
	],
	final: scene(true, true, true, false)
});
