// Prévia do Paleta na home: a barra de matiz procura a cor do alvo e mostra a nota quando para.
// Reaproveita o vaivém do `demo.ts` (o mesmo da prévia do modo). Puro, roda no Node.
import { hsvToRgb8, scoreColors } from './color.ts';
import { DEMO_CYCLE_MS, demoHue } from './demo.ts';
import type { Hsv } from './types.ts';

/** Cor-alvo fixa (azul médio). */
export const PALETA_PREVIEW_TARGET: Hsv = { h: 205, s: 0.72, v: 0.9 };

/** Onde a barra para: 4° antes da cor certa, para a nota ser realista (e não sempre 1000). */
export const PALETA_PREVIEW_STOP_HUE = PALETA_PREVIEW_TARGET.h - 4;

/** Nota do palpite parado, com a mesma conta da partida. */
export const PALETA_PREVIEW_SCORE = scoreColors(
	hsvToRgb8(PALETA_PREVIEW_TARGET),
	hsvToRgb8({ ...PALETA_PREVIEW_TARGET, h: PALETA_PREVIEW_STOP_HUE })
);

export const PALETA_PREVIEW_CYCLE = DEMO_CYCLE_MS;

export interface PaletaPreviewScene {
	/** Matiz da barra (e da cor "Você"). */
	hue: number;
	/** Barra parada no palpite: mostra a nota. */
	atStop: boolean;
}

/** Matiz `elapsed` ms depois de começar: o vaivém do demo.ts mirando o ponto de parada. */
export function paletaPreviewAt(elapsed: number): PaletaPreviewScene {
	const hue = demoHue(elapsed, PALETA_PREVIEW_STOP_HUE);
	return { hue, atStop: Math.abs(hue - PALETA_PREVIEW_STOP_HUE) < 0.5 };
}

export const PALETA_PREVIEW_FINAL: PaletaPreviewScene = { hue: PALETA_PREVIEW_STOP_HUE, atStop: true };
