import type { Snippet } from 'svelte';
import type { Rng } from '#lib/utils/random.ts';
import type { FiguraCollection } from './validarFiguras.ts';

// Tipos do Paleta. Só tipos: os arquivos puros (color, code, modes, timeline) rodam direto no Node
// nos testes, então nada de enum/namespace aqui.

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

/** Modos do Paleta. `brasileirao` (escudos da Série A) e `marcas` (logos) são modos de figura. */
export type PaletaModeId = 'classico' | 'brasileirao' | 'marcas';

/** Partida com código (relógio fixo, mesmas cores para todos) ou sozinho. */
export type MatchKind = 'code' | 'solo';

/** Uma rodada sorteada pelo modo. */
export interface PaletaRound {
	/** Cor-alvo: é o que a nota compara. */
	target: Rgb8;
	/** Dados extras do modo para desenhar (modos de figura: qual SVG). Clássico: nada. */
	item?: unknown;
	/** Nome mostrado na rodada (nome do time ou da marca). Clássico: nada. */
	label?: string;
}

/** `item` das rodadas dos modos de figura. */
export interface FiguraItem {
	collection: FiguraCollection;
	id: string;
}

/** Tempos de um modo, em ms. `null` = a fase espera o jogador (só no modo sozinho). */
export interface ModeTimings {
	/** "Prepare-se, 3, 2, 1". */
	countMs: number;
	/** Memorização; 0 = o modo não tem essa fase. */
	showMs: number;
	adjustMs: { code: number; solo: number | null };
	resultMs: { code: number; solo: number | null };
}

/** Lógica de um modo: sorteio, tempos e limites. O desenho fica num componente à parte. */
export interface PaletaModeLogic {
	id: PaletaModeId;
	/** Nome no card de escolha e na tela do código. */
	name: string;
	/** Uma linha no card de escolha. */
	blurb: string;
	/** Número do modo dentro do código da partida. Nunca reaproveitar. */
	codeIndex: number;
	maxRounds: number;
	timings: ModeTimings;
	/** Sorteia as rodadas e a posição inicial das barras. Mesmo `rng`, mesmo resultado. */
	draw(rounds: number, rng: Rng): { rounds: PaletaRound[]; starts: Hsv[] };
}

/** O que o código da partida carrega. */
export interface MatchCode {
	version: number;
	modeIndex: number;
	rounds: number;
	seed: number;
}

export type DecodeResult = { ok: true; code: MatchCode } | { ok: false; reason: 'invalid' | 'version' };

/** Fases de uma rodada, na ordem. `show` (memorização) só existe se o modo tiver `showMs > 0`. */
export type RoundPhase = 'count' | 'show' | 'adjust' | 'result';

/** Onde a partida está. `round` começa em 0; no `summary`, `round` = total e `remainingMs` = 0. */
export interface TimelinePoint {
	phase: RoundPhase | 'summary';
	round: number;
	remainingMs: number;
}

/** Telas fora da rodada, mais `playing` (dentro da partida a tela é a fase do relógio). */
export type PaletaStage = 'home' | 'setup-solo' | 'setup-code' | 'created' | 'join' | 'ready' | 'playing';

/** O que a página mostra. */
export type PaletaScreen = Exclude<PaletaStage, 'playing'> | RoundPhase | 'summary';

/** Por que o código digitado não entrou. */
export type CodeError = 'invalid' | 'version';

/** Props do componente que desenha a cor de um modo (prévia, memorização, resultado, resumo). */
export interface SwatchProps {
	/** Cor em CSS, de `rgb8ToCss`. */
	color: string;
	/** Dados extras da rodada (modos de figura: qual SVG). */
	item?: unknown;
	/**
	 * `big`: ocupa o espaço do pai. `mini`: pedaço do par na linha do resumo. `demo`: miniatura da prévia
	 * do modo, com borda fina, ocupando o espaço do pai.
	 */
	size: 'big' | 'mini' | 'demo';
	/** Conteúdo por cima da cor (ex.: Chip "Decore essa cor"). */
	children?: Snippet;
}
