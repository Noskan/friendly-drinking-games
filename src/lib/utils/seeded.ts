import type { Rng } from './random.ts';

/**
 * Gerador com semente (mulberry32): mesma semente, mesma sequência em qualquer aparelho, porque só
 * usa inteiros de 32 bits (`Math.imul`, deslocamentos) e uma divisão exata.
 *
 * Usado pela partida com código do Paleta. Mudar o algoritmo muda as cores de um mesmo código:
 * exige subir `CODE_VERSION` em `#lib/games/paleta/code.ts`.
 */
export function createSeededRng(seed: number): Rng {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = a;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}
