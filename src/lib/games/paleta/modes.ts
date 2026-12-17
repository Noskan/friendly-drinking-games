// Modos do Paleta. Cada modo define o sorteio (cor-alvo e posição inicial das barras), os tempos e o
// limite de rodadas. Barras, travar, nota, resultado, resumo, relógio e código são comuns a todos.
import type { Rng } from '#lib/utils/random.ts';
import { hsvToRgb8 } from './color.ts';
import type { Hsv, PaletaModeId, PaletaModeLogic, PaletaRound } from './types.ts';

export const MIN_ROUNDS = 3;
export const MAX_ROUNDS = 10;
export const DEFAULT_ROUNDS = 5;

/**
 * Cor dentro da faixa do jogo: sem cinza (s ≥ 0,2), sem quase-preto (v ≥ 0,25) e, como s ≥ 0,2,
 * sem quase-branco. Ordem das chamadas do rng (h, s, v) é contrato de versão do código.
 */
function pickHsv(rng: Rng): Hsv {
	const h = rng() * 360;
	const s = 0.2 + rng() * 0.8;
	const v = 0.25 + rng() * 0.75;
	return { h, s, v };
}

export const classicMode: PaletaModeLogic = {
	id: 'classico',
	codeIndex: 0,
	maxRounds: MAX_ROUNDS,
	timings: {
		countMs: 4000,
		showMs: 5000,
		adjustMs: { code: 10000, solo: null },
		resultMs: { code: 5000, solo: null }
	},
	draw(rounds, rng) {
		const drawn: PaletaRound[] = [];
		const starts: Hsv[] = [];
		for (let i = 0; i < rounds; i++) {
			drawn.push({ target: hsvToRgb8(pickHsv(rng)) });
			starts.push(pickHsv(rng));
		}
		return { rounds: drawn, starts };
	}
};

/** Todos os modos. `codeIndex` de cada um nunca é reaproveitado, nem depois de remover um modo. */
export const MODES: readonly PaletaModeLogic[] = [classicMode];

export function getMode(id: PaletaModeId): PaletaModeLogic {
	const mode = MODES.find((m) => m.id === id);
	if (!mode) throw new Error(`Paleta: modo não registrado: ${id}`);
	return mode;
}

export function getModeByCodeIndex(index: number): PaletaModeLogic | undefined {
	return MODES.find((m) => m.codeIndex === index);
}
