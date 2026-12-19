// Prévia do Sintonia na home: aparece o espectro e a dica da guia, os chutes entram na barra,
// depois as faixas coloridas revelam o alvo e quem cravou leva "+4 pts".
// Conteúdo fixo tirado do data.json (tests/previews/sintonia.test.ts confere). Puro, roda no Node.
import { defineScript } from '#lib/utils/scene.ts';

export const SINTONIA_PREVIEW = {
	spectrumId: 'vilao-heroi',
	left: 'Vilão',
	right: 'Herói',
	clue: '“Jack Sparrow”',
	target: 72,
	guesses: [
		{ name: 'Caio', value: 34 },
		{ name: 'Ana', value: 74 }
	],
	/** Índice de quem cravou na faixa de 4 pontos. */
	bullseye: 1
} as const;

export interface SintoniaPreviewScene {
	/** Chutes posicionados na barra. */
	guesses: boolean;
	/** Faixas coloridas do alvo reveladas. */
	bands: boolean;
	/** Selo "+4 pts" em destaque no acerto. */
	score: boolean;
	/** Conteúdo apagado (troca de volta). */
	hidden: boolean;
}

const scene = (
	guesses: boolean,
	bands: boolean,
	score: boolean,
	hidden: boolean
): SintoniaPreviewScene => ({ guesses, bands, score, hidden });

export const sintoniaPreviewScript = defineScript<SintoniaPreviewScene>({
	cycle: 5400,
	cues: [
		{ at: 0, state: scene(false, false, false, true) },
		{ at: 250, state: scene(false, false, false, false) },
		{ at: 850, state: scene(true, false, false, false) },
		{ at: 1850, state: scene(true, true, false, false) },
		{ at: 2550, state: scene(true, true, true, false) },
		{ at: 5000, state: scene(true, true, true, true) }
	],
	final: scene(true, true, true, false)
});
