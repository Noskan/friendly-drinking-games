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
