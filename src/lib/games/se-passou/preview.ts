// Prévia do Se passou na home: os chutes sobem e o último passa da resposta.
// Conteúdo fixo, tirado do data.json (tests/previews/se-passou.test.ts confere). Puro, roda no Node.
import { defineScript } from '#lib/utils/scene.ts';

export const SE_PASSOU_PREVIEW = {
	/** Versão curta de "Quantos países da África são membros da ONU?" (cabe na telinha). */
	question: 'Quantos países tem a África?',
	answer: 54,
	/** Topo da escala das barras. */
	max: 70,
	guesses: [
		{ name: 'Ana', value: 20 },
		{ name: 'Bia', value: 35 },
		{ name: 'Caio', value: 48 },
		{ name: 'Duda', value: 60 }
	]
} as const;

export interface SePassouPreviewScene {
	/** Quantas barras já subiram (0–4). */
	bars: number;
	/** Linha da resposta à mostra, última barra laranja com "Passou!". */
	revealed: boolean;
	/** Conteúdo apagado (troca de volta). */
	hidden: boolean;
}

const scene = (bars: number, revealed: boolean, hidden: boolean): SePassouPreviewScene => ({
	bars,
	revealed,
	hidden
});

export const sePassouPreviewScript = defineScript<SePassouPreviewScene>({
	cycle: 5400,
	cues: [
		{ at: 0, state: scene(0, false, true) },
		{ at: 250, state: scene(0, false, false) },
		{ at: 400, state: scene(1, false, false) },
		{ at: 1000, state: scene(2, false, false) },
		{ at: 1600, state: scene(3, false, false) },
		{ at: 2200, state: scene(4, false, false) },
		{ at: 2900, state: scene(4, true, false) },
		{ at: 5000, state: scene(4, true, true) }
	],
	final: scene(4, true, false)
});
