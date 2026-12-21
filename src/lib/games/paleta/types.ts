import type { Rng } from '#lib/utils/random.ts';
import type { FiguraCollection } from './validarFiguras.ts';

// Tipos do Paleta. Só tipos: os arquivos puros (color, modes, timeline, module) rodam direto no Node nos
// testes e no servidor, então nada de enum/namespace nem import do Svelte aqui (o `SwatchProps`, que usa
// `Snippet`, fica em `swatches.ts`).

/** Cor em HSV, como as barras: `h` em graus [0, 360), `s` e `v` em [0, 1]. */
export interface Hsv {
	h: number;
	s: number;
	v: number;
}

/** Cor em sRGB com canais inteiros de 0 a 255 (o que a tela mostra e o que a nota compara). */
export type Rgb8 = readonly [number, number, number];

/** Cor em CIELAB (D65): L, a, b. */
export type Lab = readonly [number, number, number];

/** Cor do card de resultado conforme a nota. */
export type ScoreTier = 'teal' | 'yellow' | 'orange';

/**
 * Modos do Paleta. `brasileirao` (escudos da Série A), `marcas` (logos), `bandeiras` e `pokemon` são modos de
 * figura.
 */
export type PaletaModeId = 'classico' | 'brasileirao' | 'marcas' | 'bandeiras' | 'pokemon';

/** Uma rodada sorteada pelo modo. */
export interface PaletaRound {
	/** Cor-alvo: é o que a nota compara. */
	target: Rgb8;
	/** Dados extras do modo para desenhar (modos de figura: qual SVG). Clássico: nada. */
	item?: unknown;
	/** Nome mostrado na rodada (do time, da marca ou do país). Clássico: nada. */
	label?: string;
}

/** `item` das rodadas dos modos de figura. */
export interface FiguraItem {
	collection: FiguraCollection;
	id: string;
}

/** Tempos de um modo no jogo sozinho, em ms (na sala, o anfitrião escolhe memorizar e pintar). */
export interface ModeTimings {
	/** "Prepare-se, 3, 2, 1". */
	countMs: number;
	/** Memorização; 0 = o modo não tem essa fase (nem na sala). */
	showMs: number;
}

/** Lógica de um modo: sorteio, tempos e limites. O desenho fica num componente à parte. */
export interface PaletaModeLogic {
	id: PaletaModeId;
	/** Nome no card de escolha e no resumo da sala. */
	name: string;
	/** Uma linha no card de escolha. */
	blurb: string;
	maxRounds: number;
	timings: ModeTimings;
	/** Sorteia as rodadas e a posição inicial das barras. Mesmo `rng`, mesmo resultado. */
	draw(rounds: number, rng: Rng): { rounds: PaletaRound[]; starts: Hsv[] };
}

/** Fases de uma rodada, na ordem. `show` (memorização) só existe se o modo tiver `showMs > 0`. */
export type RoundPhase = 'count' | 'show' | 'adjust' | 'result';

/** Telas do jogo sozinho fora da rodada, mais `playing` (dentro da partida a tela é a fase). */
export type PaletaStage = 'setup' | 'playing';

/** O que a tela do jogo sozinho mostra. */
export type PaletaScreen = 'setup' | RoundPhase | 'summary';

// Sala (cada um no seu celular). Estado e visão são JSON puro: vão para o storage da sala e pela rede.

/** O que o anfitrião escolhe na espera. Tempos em ms. */
export interface PaletaSalaSettings {
	mode: PaletaModeId;
	rounds: number;
	/** Memorizar (só vale no Clássico). */
	showMs: number;
	/** Pintar. */
	adjustMs: number;
	/** Revisão: quanto dura o resultado da rodada. Sem efeito com `manual`. */
	resultMs: number;
	/** O anfitrião passa as rodadas: o resultado espera por ele. */
	manual: boolean;
}

export interface PaletaSalaPlayer {
	id: string;
	name: string;
	/** Saiu da sala durante a partida: some das rodadas seguintes e do placar. */
	left: boolean;
}

/**
 * `round` é o índice da rodada aberta (em `next`, o da rodada com o resultado na tela): ação atrasada de
 * outra rodada é recusada.
 */
export type PaletaSalaAction =
	| { type: 'lock'; round: number; guess: Hsv }
	| { type: 'close'; round: number }
	| { type: 'next'; round: number };

/** Uma rodada sorteada no `start`. */
export interface PaletaSalaRound {
	target: Rgb8;
	item: FiguraItem | null;
	label: string | null;
	/** Posição inicial das barras, a mesma para todos. */
	start: Hsv;
}

export interface PaletaSalaClosed {
	/** Hora do servidor em que a rodada fechou: o resultado começa aí. */
	closedAt: number;
	/** Hora em que o resultado acaba e a partida segue; null = esperando alguém passar (`manual`). */
	nextAt: number | null;
	guesses: Record<string, Rgb8>;
	scores: Record<string, number>;
}

export interface PaletaSalaState {
	mode: PaletaModeId;
	/** Efetivo: 0 nos modos sem memorização. */
	showMs: number;
	adjustMs: number;
	resultMs: number;
	manual: boolean;
	startedAt: number;
	plan: PaletaSalaRound[];
	players: PaletaSalaPlayer[];
	/** Rodadas fechadas, em ordem. A rodada aberta é a de índice `closed.length`. */
	closed: PaletaSalaClosed[];
	/** Palpites já travados na rodada aberta. */
	open: Record<string, Rgb8>;
	/** O anfitrião encerrou. */
	finished: boolean;
}

export interface PaletaSalaOpenView {
	index: number;
	/** Hora do servidor do começo da contagem. */
	startsAt: number;
	item: FiguraItem | null;
	label: string | null;
	start: Hsv;
	/** Só no Clássico (o celular agenda a memorização); null nos modos de figura. */
	target: Rgb8 | null;
	/** Quem já travou, na ordem dos jogadores. */
	locked: string[];
}

export interface PaletaSalaResult {
	id: string;
	guess: Rgb8;
	/** 1 = mais perto da cor certa; empate divide a posição (1, 1, 3). */
	position: number;
	/** Nota da rodada (0 a 1000): null até a partida acabar. */
	score: number | null;
}

export interface PaletaSalaClosedView {
	index: number;
	closedAt: number;
	/** Quando o resultado acaba; null = esperando alguém passar. */
	nextAt: number | null;
	target: Rgb8;
	item: FiguraItem | null;
	label: string | null;
	/** Ordenado pela posição (empate na ordem de entrada). */
	results: PaletaSalaResult[];
}

export interface PaletaSalaView {
	mode: PaletaModeId;
	rounds: number;
	showMs: number;
	adjustMs: number;
	resultMs: number;
	manual: boolean;
	startedAt: number;
	players: PaletaSalaPlayer[];
	/** Id de quem vê, ou null para quem não joga esta partida. */
	me: string | null;
	/** Null quando a partida acabou ou enquanto o resultado espera alguém passar. */
	open: PaletaSalaOpenView | null;
	closed: PaletaSalaClosedView[];
	/** Só quando a partida acabou: soma das notas de quem não saiu. */
	totals: { id: string; score: number }[] | null;
	finished: boolean;
}
