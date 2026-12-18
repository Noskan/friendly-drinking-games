// Conversões de cor e nota do Paleta. Funções puras, testadas direto no Node.
import type { Hsv, Lab, Rgb8, ScoreTier } from './types.ts';

/**
 * HSV → sRGB 8 bits. Só aritmética básica, `min`/`max` e `round`: o resultado tem que ser
 * idêntico em qualquer aparelho, porque a cor-alvo da partida com código passa por aqui.
 */
export function hsvToRgb8({ h, s, v }: Hsv): Rgb8 {
	const channel = (n: number) => {
		const k = (n + h / 60) % 6;
		const value = v - v * s * Math.max(0, Math.min(k, 4 - k, 1));
		return Math.round(value * 255);
	};
	return [channel(5), channel(3), channel(1)];
}

/** sRGB 8 bits → HSV, o inverso de `hsvToRgb8`. Cinza não tem matiz: fica 0. */
export function rgb8ToHsv([r8, g8, b8]: Rgb8): Hsv {
	const r = r8 / 255;
	const g = g8 / 255;
	const b = b8 / 255;
	const max = Math.max(r, g, b);
	const d = max - Math.min(r, g, b);
	let h = 0;
	if (d > 0) {
		if (max === r) h = (g - b) / d;
		else if (max === g) h = (b - r) / d + 2;
		else h = (r - g) / d + 4;
		h = (h * 60 + 360) % 360;
	}
	return { h, s: max === 0 ? 0 : d / max, v: max };
}

/** Faixa da barra de Matiz em CSS: o arco-íris de 0 a 360 graus. */
export const HUE_TRACK = 'linear-gradient(to right, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00)';

/** Cor para CSS, ex.: `rgb(102 153 204)`. */
export function rgb8ToCss([r, g, b]: Rgb8): string {
	return `rgb(${r} ${g} ${b})`;
}

/** `#rrggbb` → sRGB 8 bits (ex.: a cor-alvo de um escudo). */
export function hexToRgb8(hex: string): Rgb8 {
	const channel = (i: number) => Number.parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
	return [channel(0), channel(1), channel(2)];
}

/** Canal sRGB (0–1) para linear. */
function toLinear(c: number): number {
	return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

/** sRGB 8 bits → XYZ → CIELAB, com branco de referência D65. */
export function rgb8ToLab(rgb: Rgb8): Lab {
	const [r, g, b] = rgb.map((c) => toLinear(c / 255)) as [number, number, number];
	const x = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047;
	const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
	const z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883;
	const f = (t: number) => (t > 216 / 24389 ? Math.cbrt(t) : ((24389 / 27) * t + 16) / 116);
	const fx = f(x);
	const fy = f(y);
	const fz = f(z);
	return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

const DEG = 180 / Math.PI;
const RAD = Math.PI / 180;

/** Matiz em graus [0, 360) a partir de a′ e b; 0 quando a cor não tem croma. */
function hueDegrees(b: number, aPrime: number): number {
	if (aPrime === 0 && b === 0) return 0;
	const h = Math.atan2(b, aPrime) * DEG;
	return h < 0 ? h + 360 : h;
}

/**
 * Diferença de cor CIEDE2000 (kL = kC = kH = 1), na formulação de Sharma, Wu e Dalal (2005).
 * Conferida contra os 34 pares de referência do artigo.
 */
export function deltaE2000([L1, a1, b1]: Lab, [L2, a2, b2]: Lab): number {
	const C1 = Math.hypot(a1, b1);
	const C2 = Math.hypot(a2, b2);
	const Cbar7 = ((C1 + C2) / 2) ** 7;
	const G = 0.5 * (1 - Math.sqrt(Cbar7 / (Cbar7 + 25 ** 7)));
	const a1p = (1 + G) * a1;
	const a2p = (1 + G) * a2;
	const C1p = Math.hypot(a1p, b1);
	const C2p = Math.hypot(a2p, b2);
	const h1p = hueDegrees(b1, a1p);
	const h2p = hueDegrees(b2, a2p);

	const dLp = L2 - L1;
	const dCp = C2p - C1p;
	let dhp = 0;
	if (C1p * C2p !== 0) {
		dhp = h2p - h1p;
		if (dhp > 180) dhp -= 360;
		else if (dhp < -180) dhp += 360;
	}
	const dHp = 2 * Math.sqrt(C1p * C2p) * Math.sin((dhp / 2) * RAD);

	const Lbarp = (L1 + L2) / 2;
	const Cbarp = (C1p + C2p) / 2;
	let hbarp: number;
	if (C1p * C2p === 0) hbarp = h1p + h2p;
	else if (Math.abs(h1p - h2p) <= 180) hbarp = (h1p + h2p) / 2;
	else hbarp = h1p + h2p < 360 ? (h1p + h2p + 360) / 2 : (h1p + h2p - 360) / 2;

	const T =
		1 -
		0.17 * Math.cos((hbarp - 30) * RAD) +
		0.24 * Math.cos(2 * hbarp * RAD) +
		0.32 * Math.cos((3 * hbarp + 6) * RAD) -
		0.2 * Math.cos((4 * hbarp - 63) * RAD);
	const dTheta = 30 * Math.exp(-(((hbarp - 275) / 25) ** 2));
	const Cbarp7 = Cbarp ** 7;
	const RC = 2 * Math.sqrt(Cbarp7 / (Cbarp7 + 25 ** 7));
	const SL = 1 + (0.015 * (Lbarp - 50) ** 2) / Math.sqrt(20 + (Lbarp - 50) ** 2);
	const SC = 1 + 0.045 * Cbarp;
	const SH = 1 + 0.015 * Cbarp * T;
	const RT = -Math.sin(2 * dTheta * RAD) * RC;

	const l = dLp / SL;
	const c = dCp / SC;
	const hh = dHp / SH;
	return Math.sqrt(l * l + c * c + hh * hh + RT * c * hh);
}

/**
 * Nota de 0 a 1000: metade (500) com ΔE 12. Curva calibrada pelo usuário jogando o protótipo;
 * não trocar sem ele (a OKLab foi testada e recusada).
 */
export function scoreFromDeltaE(dE: number): number {
	return Math.round(1000 / (1 + (dE / 12) ** 2.5));
}

/** Nota do palpite contra a cor-alvo. */
export function scoreColors(target: Rgb8, guess: Rgb8): number {
	return scoreFromDeltaE(deltaE2000(rgb8ToLab(target), rgb8ToLab(guess)));
}

/** Cor do card de resultado: verde-água foi bem, amarelo meio termo, laranja passou longe. */
export function scoreTier(score: number): ScoreTier {
	if (score >= 800) return 'teal';
	if (score >= 400) return 'yellow';
	return 'orange';
}

/** Frase do resultado. */
export function scoreReaction(score: number): string {
	if (score >= 950) return 'Na mosca!';
	if (score >= 800) return 'Muito perto.';
	if (score >= 600) return 'Dá pro gasto.';
	if (score >= 350) return 'Mais ou menos.';
	return 'Passou longe. Acontece.';
}
