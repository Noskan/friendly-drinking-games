// Modos do Paleta. Cada modo define o sorteio (cor-alvo e posição inicial das barras), os tempos e o
// limite de rodadas. Barras, travar, nota, resultado, resumo, relógio e código são comuns a todos.
import { shuffle, type Rng } from '#lib/utils/random.ts';
import { hexToRgb8, hsvToRgb8 } from './color.ts';
import rawEscudos from './escudos/escudos.json' with { type: 'json' };
import type { Escudo } from './escudos/validar.ts';
import type { EscudoItem, Hsv, ModeTimings, PaletaModeId, PaletaModeLogic, PaletaRound } from './types.ts';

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

const CLASSIC_TIMINGS: ModeTimings = {
	countMs: 4000,
	showMs: 5000,
	adjustMs: { code: 10000, solo: null },
	resultMs: { code: 5000, solo: null }
};

export const classicMode: PaletaModeLogic = {
	id: 'classico',
	name: 'Clássico',
	blurb: 'Uma cor aparece, some, e você refaz de cabeça.',
	codeIndex: 0,
	maxRounds: MAX_ROUNDS,
	timings: CLASSIC_TIMINGS,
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

interface EscudosModeOptions {
	id: PaletaModeId;
	codeIndex: number;
	name: string;
	blurb: string;
	escudos: readonly Pick<Escudo, 'id' | 'name' | 'target'>[];
}

/**
 * Modo Escudos: cada rodada é um escudo da lista, sem repetir, e a cor-alvo é a da região vazada.
 * Não tem memorização: o jogador pinta de cabeça. Ordem das chamadas do rng (embaralhar a lista, depois
 * uma posição de barras por rodada) é contrato de versão do código. Mudar a lista muda o sorteio.
 */
export function createEscudosMode({ escudos, ...info }: EscudosModeOptions): PaletaModeLogic {
	return {
		...info,
		maxRounds: Math.min(MAX_ROUNDS, escudos.length),
		timings: { ...CLASSIC_TIMINGS, showMs: 0 },
		draw(rounds, rng) {
			const picked = shuffle(escudos, rng).slice(0, rounds);
			const drawn = picked.map((escudo): PaletaRound => {
				const item: EscudoItem = { id: escudo.id };
				return { target: hexToRgb8(escudo.target), item, label: escudo.name };
			});
			return { rounds: drawn, starts: picked.map(() => pickHsv(rng)) };
		}
	};
}

/** Escudos da Série A 2026. A lista é validada contra os SVGs em `escudos/escudos.ts`. */
export const brasileiraoMode = createEscudosMode({
	id: 'brasileirao',
	codeIndex: 1,
	name: 'Brasileirão Série A',
	blurb: 'Pinta o escudo do time com a cor certa, de cabeça.',
	escudos: rawEscudos
});

/** Todos os modos. `codeIndex` de cada um nunca é reaproveitado, nem depois de remover um modo. */
export const MODES: readonly PaletaModeLogic[] = [classicMode, brasileiraoMode];

export function getMode(id: PaletaModeId): PaletaModeLogic {
	const mode = MODES.find((m) => m.id === id);
	if (!mode) throw new Error(`Paleta: modo não registrado: ${id}`);
	return mode;
}

export function getModeByCodeIndex(index: number): PaletaModeLogic | undefined {
	return MODES.find((m) => m.codeIndex === index);
}
