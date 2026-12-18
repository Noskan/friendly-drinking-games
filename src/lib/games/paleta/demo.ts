// Prévia de cada modo na tela de escolha: a figura (ou o bloco de cor) com a barra de Matiz indo e
// voltando, parando um instante na cor certa. Funções puras, testadas direto no Node.
import type { Rng } from '#lib/utils/random.ts';
import { rgb8ToHsv } from './color.ts';
import type { Hsv, PaletaModeLogic } from './types.ts';

/** Fim da barra de Matiz, como no ajuste (0–359). */
export const HUE_MAX = 359;

/** O que a prévia de um modo mostra. */
export interface DemoPick {
	/** Dados extras para desenhar (modos de figura: qual SVG). */
	item?: unknown;
	/** Cor-alvo: a prévia mantém saturação e brilho e só mexe na matiz. */
	target: Hsv;
}

/** Sorteia o exemplo da prévia com o próprio sorteio do modo: uma rodada. */
export function pickDemo(mode: PaletaModeLogic, rng: Rng): DemoPick {
	const round = mode.draw(1, rng).rounds[0];
	if (!round) throw new Error(`Paleta: modo sem rodada para a prévia: ${mode.id}`);
	return { item: round.item, target: rgb8ToHsv(round.target) };
}

/** Distância máxima, em graus, entre a cor certa e um ponto de volta. */
const REACH = 150;
/** Lado da barra com menos que isso não ganha ponto: a ida seria curta demais para notar. */
const MIN_SIDE = 60;

/**
 * Os dois pontos longe da cor certa por onde a barra passa. Um de cada lado quando cabe; com a cor perto
 * de uma ponta da barra, os dois ficam do lado comprido, a distâncias diferentes.
 */
export function demoStops(targetHue: number): [number, number] {
	const left = targetHue;
	const right = HUE_MAX - targetHue;
	if (left >= MIN_SIDE && right >= MIN_SIDE) {
		return [targetHue - Math.min(left, REACH), targetHue + Math.min(right, REACH)];
	}
	const dir = right > left ? 1 : -1;
	return [targetHue + dir * REACH, targetHue + (dir * REACH) / 2];
}

/** Trechos do loop: aonde a barra vai e em quanto tempo. Trecho para o mesmo ponto = pausa. */
const LEGS: readonly { to: 'target' | 'far1' | 'far2'; ms: number }[] = [
	{ to: 'target', ms: 1400 },
	{ to: 'target', ms: 1100 },
	{ to: 'far2', ms: 1200 },
	{ to: 'far2', ms: 200 },
	{ to: 'target', ms: 1400 },
	{ to: 'target', ms: 1100 },
	{ to: 'far1', ms: 1200 },
	{ to: 'far1', ms: 200 }
];

/** Duração de uma volta inteira do loop. */
export const DEMO_CYCLE_MS = LEGS.reduce((sum, leg) => sum + leg.ms, 0);

/** Acelera e freia, como um dedo arrastando. */
function easeInOut(t: number): number {
	return t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
}

/**
 * Matiz da prévia `elapsedMs` depois de começar. Começa no primeiro ponto longe, vai até a cor certa,
 * segura, passa pelo outro ponto e volta. A volta termina onde começa, então o loop não salta.
 */
export function demoHue(elapsedMs: number, targetHue: number): number {
	const target = Math.min(HUE_MAX, Math.max(0, targetHue));
	const [far1, far2] = demoStops(target);
	const at = { target, far1, far2 };
	let t = ((elapsedMs % DEMO_CYCLE_MS) + DEMO_CYCLE_MS) % DEMO_CYCLE_MS;
	let from = far1;
	for (const leg of LEGS) {
		const to = at[leg.to];
		if (t < leg.ms) return from + (to - from) * easeInOut(t / leg.ms);
		t -= leg.ms;
		from = to;
	}
	return from;
}
