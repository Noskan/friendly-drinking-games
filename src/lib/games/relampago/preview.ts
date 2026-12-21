// Prévia do Relâmpago na home: uma rodada de Sinal verde. A tela laranja ("Espere…"), o verde ("AGORA!") e o
// resultado, em que quem queimou perde um copinho. Valores fixos, conferidos contra as regras do jogo
// (tests/previews/relampago.test.ts). Puro, roda no Node.
import { defineScript } from '#lib/utils/scene.ts';

export const RELAMPAGO_PREVIEW = {
	prova: 'Sinal verde',
	entries: [
		{ name: 'Bia', value: 231, text: '0,231s', lost: false },
		{ name: 'Rui', value: 284, text: '0,284s', lost: false },
		{ name: 'Tati', value: null, text: 'queimou', lost: true }
	]
} as const;

export interface RelampagoPreviewScene {
	/** wait: laranja, "Espere…"; go: verde, "AGORA!"; result: tempos e quem perdeu. */
	step: 'wait' | 'go' | 'result';
	/** Conteúdo apagado (troca de volta). */
	hidden: boolean;
}

const scene = (step: RelampagoPreviewScene['step'], hidden: boolean): RelampagoPreviewScene => ({ step, hidden });

export const relampagoPreviewScript = defineScript<RelampagoPreviewScene>({
	cycle: 5600,
	cues: [
		{ at: 0, state: scene('wait', true) },
		{ at: 250, state: scene('wait', false) },
		{ at: 1700, state: scene('go', false) },
		{ at: 2500, state: scene('result', false) },
		{ at: 5200, state: scene('result', true) }
	],
	final: scene('result', false)
});
