// Modos do Paleta. Cada modo define o sorteio (cor-alvo e posição inicial das barras), os tempos e o
// limite de rodadas. Barras, travar, nota, resultado, resumo e relógio são comuns a todos.
// Sem JSON: o servidor importa este arquivo; as listas das figuras entram por `createModes` (o site monta os
// modos em `catalog.ts`).
import { shuffle, type Rng } from '#lib/utils/random.ts';
import { hexToRgb8, hsvToRgb8 } from './color.ts';
import type { Figura, FiguraCollection } from './validarFiguras.ts';
import type { FiguraItem, Hsv, ModeTimings, PaletaModeId, PaletaModeLogic, PaletaRound } from './types.ts';

export const MIN_ROUNDS = 3;
export const MAX_ROUNDS = 10;
export const DEFAULT_ROUNDS = 5;
/** Mínimo de pessoas para começar uma partida em sala. */
export const SALA_MIN_PLAYERS = 2;

/**
 * Cor dentro da faixa do jogo: sem cinza (s ≥ 0,2), sem quase-preto (v ≥ 0,25) e, como s ≥ 0,2,
 * sem quase-branco.
 */
function pickHsv(rng: Rng): Hsv {
	const h = rng() * 360;
	const s = 0.2 + rng() * 0.8;
	const v = 0.25 + rng() * 0.75;
	return { h, s, v };
}

const CLASSIC_TIMINGS: ModeTimings = { countMs: 4000, showMs: 5000 };

export const classicMode: PaletaModeLogic = {
	id: 'classico',
	name: 'Clássico',
	blurb: 'Uma cor aparece, some, e você refaz de cabeça.',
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

/** O que o sorteio usa de cada figura. */
export type FiguraEntry = Pick<Figura, 'id' | 'name' | 'target'>;

/** Listas das figuras de cada coleção (dos JSONs gerados pelos scripts). */
export interface PaletaFiguras {
	escudos: readonly FiguraEntry[];
	marcas: readonly FiguraEntry[];
}

interface FigurasModeOptions {
	id: PaletaModeId;
	name: string;
	blurb: string;
	collection: FiguraCollection;
	figuras: readonly FiguraEntry[];
}

/**
 * Modo de figura (escudos, marcas): cada rodada é uma figura da lista, sem repetir, e a cor-alvo é a da
 * região vazada.
 * Não tem memorização: o jogador pinta de cabeça.
 */
export function createFigurasMode({ collection, figuras, ...info }: FigurasModeOptions): PaletaModeLogic {
	return {
		...info,
		maxRounds: Math.min(MAX_ROUNDS, figuras.length),
		timings: { ...CLASSIC_TIMINGS, showMs: 0 },
		draw(rounds, rng) {
			const picked = shuffle(figuras, rng).slice(0, rounds);
			const drawn = picked.map((figura): PaletaRound => {
				const item: FiguraItem = { collection, id: figura.id };
				return { target: hexToRgb8(figura.target), item, label: figura.name };
			});
			return { rounds: drawn, starts: picked.map(() => pickHsv(rng)) };
		}
	};
}

/** Todos os modos, na ordem da tela de escolha: Clássico, Brasileirão (escudos da Série A) e Marcas. */
export function createModes(figuras: PaletaFiguras): readonly PaletaModeLogic[] {
	return [
		classicMode,
		createFigurasMode({
			id: 'brasileirao',
			name: 'Brasileirão Série A',
			blurb: 'Pinte o escudo do time com a cor certa, de cabeça.',
			collection: 'escudos',
			figuras: figuras.escudos
		}),
		createFigurasMode({
			id: 'marcas',
			name: 'Marcas',
			blurb: 'Pinte o logo com a cor da marca, de cabeça.',
			collection: 'marcas',
			figuras: figuras.marcas
		})
	];
}

export function findMode(modes: readonly PaletaModeLogic[], id: PaletaModeId): PaletaModeLogic | undefined {
	return modes.find((m) => m.id === id);
}
