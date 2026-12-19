// Prévia do Caô na home: aparece um fato real com lacuna e duas opções; alguém cai no caô da Bia
// e a revelação mostra qual era a mentira (+1 pt) e qual era a verdade absurda.
// Conteúdo fixo tirado do data.json (tests/previews/cao.test.ts confere). Puro, roda no Node.
import { defineScript } from '#lib/utils/scene.ts';

export const CAO_PREVIEW = {
	promptId: 'escocia-unicornio',
	prompt: 'O animal nacional oficial da Escócia é ____.',
	options: [
		{ text: 'Ovelha-negra', tag: 'Caô de Bia · +1', isTruth: false },
		{ text: 'O unicórnio', tag: 'Verdade', isTruth: true }
	],
	/** Índice da mentira em que alguém caiu. */
	fooled: 0,
	/** Índice da resposta verdadeira. */
	truth: 1
} as const;

export interface CaoPreviewScene {
	/** Alguém escolheu a mentira. */
	picked: boolean;
	/** Revelação: mentira em amarelo (com autor/+1) e verdade em verde. */
	revealed: boolean;
	/** Conteúdo apagado (troca de volta). */
	hidden: boolean;
}

const scene = (picked: boolean, revealed: boolean, hidden: boolean): CaoPreviewScene => ({
	picked,
	revealed,
	hidden
});

export const caoPreviewScript = defineScript<CaoPreviewScene>({
	cycle: 5200,
	cues: [
		{ at: 0, state: scene(false, false, true) },
		{ at: 250, state: scene(false, false, false) },
		{ at: 1200, state: scene(true, false, false) },
		{ at: 1950, state: scene(true, true, false) },
		{ at: 4800, state: scene(true, true, true) }
	],
	final: scene(true, true, false)
});
