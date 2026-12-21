// Prévia do Vai na onda na home: a categoria, três respostas e o agrupamento. "morango" e "Morangos" se juntam
// (a onda, +1 cada) e "cereja" fica sem ninguém igual. Conteúdo fixo, tirado do data.json (tests/previews/vai-na-onda.test.ts
// confere, inclusive pelo agrupamento do jogo). Puro, roda no Node.
import { defineScript } from '#lib/utils/scene.ts';

export const VAI_NA_ONDA_PREVIEW = {
	promptId: 'fruta-vermelha',
	categoryName: 'Comida',
	prompt: 'Uma fruta vermelha',
	answers: [
		{ name: 'Bia', text: 'morango' },
		{ name: 'Rui', text: 'Morangos' },
		{ name: 'Tati', text: 'cereja' }
	],
	groups: [
		{ label: 'morango', names: 'Bia e Rui', tag: '+1 cada', wave: true },
		{ label: 'cereja', names: 'Tati', tag: 'ninguém igual', wave: false }
	]
} as const;

export interface VaiNaOndaPreviewScene {
	/** Respostas na tela. */
	answered: boolean;
	/** Respostas trocadas pelos grupos: a onda em amarelo, a sozinha em laranja. */
	grouped: boolean;
	/** Conteúdo apagado (troca de volta). */
	hidden: boolean;
}

const scene = (answered: boolean, grouped: boolean, hidden: boolean): VaiNaOndaPreviewScene => ({
	answered,
	grouped,
	hidden
});

export const vaiNaOndaPreviewScript = defineScript<VaiNaOndaPreviewScene>({
	cycle: 5200,
	cues: [
		{ at: 0, state: scene(false, false, true) },
		{ at: 250, state: scene(false, false, false) },
		{ at: 1000, state: scene(true, false, false) },
		{ at: 2200, state: scene(true, true, false) },
		{ at: 4800, state: scene(true, true, true) }
	],
	final: scene(true, true, false)
});
