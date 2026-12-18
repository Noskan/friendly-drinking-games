// Prévia do Quiz na home: alguém erra a capital da Austrália e a certa aparece.
// Conteúdo fixo, tirado do data.json (tests/previews/quiz.test.ts confere). Puro, roda no Node.
import { defineScript } from '#lib/utils/scene.ts';

export const QUIZ_PREVIEW = {
	question: 'Qual é a capital da Austrália?',
	options: ['Sydney', 'Canberra', 'Melbourne'],
	/** Índice em `options` da alternativa tocada (errada). */
	wrong: 0,
	/** Índice em `options` da alternativa certa. */
	right: 1
} as const;

/**
 * blank: apagado (troca de volta) · idle: pergunta neutra · press: a errada afunda · wrong: ela fica
 * laranja e treme · reveal: a certa fica verde · fade: apaga para recomeçar.
 */
export type QuizPreviewPhase = 'blank' | 'idle' | 'press' | 'wrong' | 'reveal' | 'fade';

export const quizPreviewScript = defineScript<QuizPreviewPhase>({
	cycle: 4800,
	cues: [
		{ at: 0, state: 'blank' },
		{ at: 250, state: 'idle' },
		{ at: 1200, state: 'press' },
		{ at: 1450, state: 'wrong' },
		{ at: 2100, state: 'reveal' },
		{ at: 4400, state: 'fade' }
	],
	final: 'reveal'
});
