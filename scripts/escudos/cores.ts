/** Cor em CIELAB (branco D65). */
export interface Lab {
	L: number;
	a: number;
	b: number;
}

/** Croma CIELAB (C*ab) mínimo para uma cor contar como cromática (não preto, branco ou cinza). */
export const MIN_CHROMA = 10;

/** ΔE2000 abaixo disso: dois hex são o mesmo tom (variação de arquivo, não cor diferente). */
export const SAME_TONE = 2.3;

const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

/** `#rgb` ou `#rrggbb` em qualquer caixa vira `#rrggbb` minúsculo; o resto vira `null`. */
export function normalizeHex(value: string): string | null {
	const match = HEX.exec(value.trim());
	if (!match?.[1]) return null;
	const digits = match[1].toLowerCase();
	if (digits.length === 6) return `#${digits}`;
	return `#${[...digits].map((d) => d + d).join('')}`;
}

function srgbToLinear(channel: number): number {
	const c = channel / 255;
	return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

// Branco de referência D65.
const XN = 0.95047;
const YN = 1;
const ZN = 1.08883;
const EPSILON = (6 / 29) ** 3;

function labF(t: number): number {
	return t > EPSILON ? Math.cbrt(t) : t / (3 * (6 / 29) ** 2) + 4 / 29;
}

/** sRGB → linear → XYZ → CIELAB (D65). Lança erro se `hex` não for um hex válido. */
export function toLab(hex: string): Lab {
	const normalized = normalizeHex(hex);
	if (!normalized) throw new Error(`cor inválida: ${hex}`);
	const [r, g, b] = [1, 3, 5].map((i) => srgbToLinear(parseInt(normalized.slice(i, i + 2), 16))) as [
		number,
		number,
		number
	];
	const x = 0.4124564 * r + 0.3575761 * g + 0.1804375 * b;
	const y = 0.2126729 * r + 0.7151522 * g + 0.072175 * b;
	const z = 0.0193339 * r + 0.119192 * g + 0.9503041 * b;
	const fx = labF(x / XN);
	const fy = labF(y / YN);
	const fz = labF(z / ZN);
	return { L: 116 * fy - 16, a: 500 * (fx - fy), b: 200 * (fy - fz) };
}

const DEG = Math.PI / 180;

function hueDegrees(b: number, a: number): number {
	if (a === 0 && b === 0) return 0;
	const h = Math.atan2(b, a) / DEG;
	return h < 0 ? h + 360 : h;
}

/** Diferença de cor CIEDE2000 (Sharma, Wu e Dalal, 2005). */
export function deltaE2000(x: Lab, y: Lab): number {
	const c1 = Math.hypot(x.a, x.b);
	const c2 = Math.hypot(y.a, y.b);
	const cMean7 = ((c1 + c2) / 2) ** 7;
	const g = 0.5 * (1 - Math.sqrt(cMean7 / (cMean7 + 25 ** 7)));
	const a1 = (1 + g) * x.a;
	const a2 = (1 + g) * y.a;
	const c1p = Math.hypot(a1, x.b);
	const c2p = Math.hypot(a2, y.b);
	const h1p = hueDegrees(x.b, a1);
	const h2p = hueDegrees(y.b, a2);

	const dL = y.L - x.L;
	const dC = c2p - c1p;
	let dh = 0;
	if (c1p * c2p !== 0) {
		dh = h2p - h1p;
		if (dh > 180) dh -= 360;
		else if (dh < -180) dh += 360;
	}
	const dH = 2 * Math.sqrt(c1p * c2p) * Math.sin((dh / 2) * DEG);

	const lMean = (x.L + y.L) / 2;
	const cMeanP = (c1p + c2p) / 2;
	let hMean = h1p + h2p;
	if (c1p * c2p !== 0) {
		if (Math.abs(h1p - h2p) <= 180) hMean = (h1p + h2p) / 2;
		else if (h1p + h2p < 360) hMean = (h1p + h2p + 360) / 2;
		else hMean = (h1p + h2p - 360) / 2;
	}

	const t =
		1 -
		0.17 * Math.cos((hMean - 30) * DEG) +
		0.24 * Math.cos(2 * hMean * DEG) +
		0.32 * Math.cos((3 * hMean + 6) * DEG) -
		0.2 * Math.cos((4 * hMean - 63) * DEG);
	const dTheta = 30 * Math.exp(-(((hMean - 275) / 25) ** 2));
	const cMeanP7 = cMeanP ** 7;
	const rc = 2 * Math.sqrt(cMeanP7 / (cMeanP7 + 25 ** 7));
	const sl = 1 + (0.015 * (lMean - 50) ** 2) / Math.sqrt(20 + (lMean - 50) ** 2);
	const sc = 1 + 0.045 * cMeanP;
	const sh = 1 + 0.015 * cMeanP * t;
	const rt = -Math.sin(2 * dTheta * DEG) * rc;

	const l = dL / sl;
	const c = dC / sc;
	const h = dH / sh;
	return Math.sqrt(l * l + c * c + h * h + rt * c * h);
}

/** ΔE2000 entre dois hex. */
export function colorDistance(a: string, b: string): number {
	return deltaE2000(toLab(a), toLab(b));
}

/** true se o croma CIELAB passar de `MIN_CHROMA` (ou seja, não é preto, branco nem cinza). */
export function isChromatic(hex: string): boolean {
	const { a, b } = toLab(hex);
	return Math.hypot(a, b) >= MIN_CHROMA;
}

/**
 * Agrupa tons quase iguais por ligação simples: duas cores ficam no mesmo grupo se houver uma
 * corrente de vizinhas a menos de `threshold`. Grupos e membros seguem a ordem da entrada.
 */
export function groupTones(colors: string[], threshold = SAME_TONE): string[][] {
	const parent = colors.map((_, i) => i);
	const root = (i: number): number => {
		while (parent[i] !== i) i = parent[i] as number;
		return i;
	};
	for (let i = 0; i < colors.length; i++) {
		for (let j = i + 1; j < colors.length; j++) {
			if (colorDistance(colors[i] as string, colors[j] as string) < threshold) {
				const [ri, rj] = [root(i), root(j)];
				// A raiz fica sempre no índice menor, para o grupo seguir a primeira aparição.
				if (ri !== rj) parent[Math.max(ri, rj)] = Math.min(ri, rj);
			}
		}
	}
	const groups = new Map<number, string[]>();
	colors.forEach((color, i) => {
		const r = root(i);
		const group = groups.get(r);
		if (group) group.push(color);
		else groups.set(r, [color]);
	});
	return [...groups.values()];
}

/** Cores de `colors` que não estão em `tones` mas ficam a menos de `SAME_TONE` de algum deles. */
export function forgottenTones(colors: string[], tones: string[]): string[] {
	return colors.filter(
		(color) => !tones.includes(color) && tones.some((tone) => colorDistance(color, tone) < SAME_TONE)
	);
}

/** Tons de `tones` que não existem em `colors` (erro de digitação ou curadoria velha). */
export function missingTones(colors: string[], tones: string[]): string[] {
	return tones.filter((tone) => !colors.includes(tone));
}
