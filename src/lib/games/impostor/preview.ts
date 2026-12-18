// Prévia do Impostor na home: as cartas viram e uma tem outra palavra (o impostor nem sabe).
// Conteúdo fixo, um par do data.json (tests/previews/impostor.test.ts confere). Puro, roda no Node.
import { defineScript } from '#lib/utils/scene.ts';

export const IMPOSTOR_PREVIEW = {
	words: ['Praia', 'Praia', 'Piscina', 'Praia'],
	/** Índice da carta do impostor (palavra diferente). */
	odd: 2,
	caption: 'Todo mundo tem a mesma palavra…',
	revealCaption: '…menos um.'
} as const;

export interface ImpostorPreviewScene {
	/** Quantas cartas já viraram (0–4). */
	open: number;
	/** Carta diferente destacada e legenda de revelação. */
	reveal: boolean;
}

const scene = (open: number, reveal: boolean): ImpostorPreviewScene => ({ open, reveal });

export const impostorPreviewScript = defineScript<ImpostorPreviewScene>({
	cycle: 5600,
	cues: [
		{ at: 0, state: scene(0, false) },
		{ at: 500, state: scene(1, false) },
		{ at: 1000, state: scene(2, false) },
		{ at: 1500, state: scene(3, false) },
		{ at: 2000, state: scene(4, false) },
		{ at: 2500, state: scene(4, true) },
		{ at: 4800, state: scene(0, false) }
	],
	final: scene(4, true)
});
