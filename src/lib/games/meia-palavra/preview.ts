// Prévia do Meia palavra na home: o começo do ditado, duas respostas escritas e a revelação, que perdoa o erro
// de digitação e recusa a invenção. Conteúdo fixo, tirado do data.json (tests/previews/meia-palavra.test.ts
// confere, inclusive pela correção do jogo). Puro, roda no Node.
import { defineScript } from '#lib/utils/scene.ts';

export const MEIA_PALAVRA_PREVIEW = {
	phraseId: 'casa-de-ferreiro',
	categoryName: 'Ditado popular',
	start: 'Casa de ferreiro,',
	answer: 'espeto de pau',
	answers: [
		{ name: 'Bia', text: 'espeto de pal', correct: true, tag: '+3' },
		{ name: 'Rui', text: 'martelo de aço', correct: false, tag: 'Errou' }
	]
} as const;

export interface MeiaPalavraPreviewScene {
	/** Respostas escritas. */
	answered: boolean;
	/** Resposta certa à mostra; acerto em verde e erro em laranja. */
	revealed: boolean;
	/** Conteúdo apagado (troca de volta). */
	hidden: boolean;
}

const scene = (answered: boolean, revealed: boolean, hidden: boolean): MeiaPalavraPreviewScene => ({
	answered,
	revealed,
	hidden
});

export const meiaPalavraPreviewScript = defineScript<MeiaPalavraPreviewScene>({
	cycle: 5200,
	cues: [
		{ at: 0, state: scene(false, false, true) },
		{ at: 250, state: scene(false, false, false) },
		{ at: 1000, state: scene(true, false, false) },
		{ at: 2000, state: scene(true, true, false) },
		{ at: 4800, state: scene(true, true, true) }
	],
	final: scene(true, true, false)
});
