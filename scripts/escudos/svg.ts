import { optimize } from 'svgo';
import { normalizeHex } from './cores.ts';

/** Valores de fill/stroke que não são cor e podem ficar como estão. */
const NOT_A_COLOR = new Set(['none', 'transparent', 'inherit']);

/**
 * Únicos elementos aceitos. O SVG vem de fora e o jogo põe inline com {@html}: lista branca, não
 * negra, para não passar <set>/<animate> (que reescrevem href ou fill), <a>, <foreignObject> etc.
 */
const ALLOWED_ELEMENTS = new Set([
	'svg',
	'g',
	'path',
	'rect',
	'circle',
	'ellipse',
	'line',
	'polyline',
	'polygon',
	'defs',
	'clipPath',
	'symbol',
	'use',
	'title',
	'desc',
	'text',
	'tspan'
]);

/** Atributo fill/stroke (não pega fill-rule, data-fill etc.). */
const PAINT_ATTR = /(?<=\s)(fill|stroke)="([^"]*)"/g;
const STYLE_ATTR = /(?<=\s)style="([^"]*)"/g;
const PAINT_DECL = /(^|;)(\s*)(fill|stroke)(\s*:\s*)([^;]+)/g;

/**
 * Padroniza um SVG para a curadoria e o jogo: CSS e `style` viram atributos, cores viram
 * `#rrggbb` minúsculo, sai largura/altura fixa (fica o viewBox) e todo id ganha o prefixo
 * `<idPrefix>-`, para vários escudos inline na mesma página não trocarem `clipPath` entre si.
 */
export function normalizeSvg(svg: string, idPrefix: string): string {
	const { data } = optimize(svg, {
		multipass: true,
		plugins: [
			// O SVG vem de fora e o jogo põe inline: nada de <script> nem on*="...".
			'removeScripts',
			// Antes do preset, para o convertColors do preset ver as cores que estavam em CSS.
			// Escudos exportados do Illustrator usam a mesma classe em vários elementos.
			{ name: 'inlineStyles', params: { onlyMatchedOnce: false } },
			'convertStyleToAttrs',
			{
				name: 'preset-default',
				params: {
					overrides: {
						convertColors: {
							names2hex: true,
							rgb2hex: true,
							convertCase: 'lower',
							shorthex: false,
							shortname: false,
							currentColor: false
						}
					}
				}
			},
			'removeDimensions',
			{ name: 'prefixIds', params: { prefix: idPrefix, delim: '-' } }
		]
	});
	// O SVGO não expande #rgb que já veio curto.
	return mapPaints(data, (value) => normalizeHex(value) ?? value).svg;
}

/** Aplica `fn` a cada valor de fill/stroke (atributo ou declaração em `style`). */
function mapPaints(svg: string, fn: (value: string) => string): { svg: string; changed: number } {
	let changed = 0;
	const swap = (value: string): string => {
		const next = fn(value.trim());
		if (next !== value.trim()) changed++;
		return next;
	};
	const out = svg
		.replace(PAINT_ATTR, (_, prop: string, value: string) => `${prop}="${swap(value)}"`)
		.replace(
			STYLE_ATTR,
			(_, style: string) =>
				`style="${style.replace(
					PAINT_DECL,
					(_m, sep: string, space: string, prop: string, colon: string, value: string) =>
						`${sep}${space}${prop}${colon}${swap(value)}`
				)}"`
		);
	return { svg: out, changed };
}

/** Todos os valores de fill/stroke, na ordem em que aparecem. */
function paintValues(svg: string): string[] {
	const values: string[] = [];
	mapPaints(svg, (value) => {
		values.push(value);
		return value;
	});
	return values;
}

/**
 * Motivo para recusar um SVG já normalizado, ou `null` se ele serve. Recusa o que o jogo não
 * consegue pintar com uma cor chapada ou não pode pôr inline com segurança: elemento fora da lista
 * (gradiente, filtro, máscara, imagem, CSS, animação, link...), href externo, `color` ou
 * `currentColor` já no original e fill/stroke em formato desconhecido.
 */
export function rejectionReason(svg: string): string | null {
	for (const [, element] of svg.matchAll(/<([a-zA-Z][\w:-]*)/g)) {
		if (!ALLOWED_ELEMENTS.has(element as string)) return `tem <${element}>`;
	}
	for (const [, href] of svg.matchAll(/(?<=\s)(?:xlink:)?href="([^"]*)"/g)) {
		if (!href?.startsWith('#')) return `href externo: ${href}`;
	}
	// `color` pintaria um currentColor que já existisse, por fora da troca da cor-alvo.
	if (/(?<=\s)color="/.test(svg) || /(?<=["\s;])color\s*:/.test(svg)) return 'tem atributo color';
	for (const value of paintValues(svg)) {
		if (value.startsWith('url(')) return `pinta com url(...)`;
		if (value.toLowerCase() === 'currentcolor') return 'já usa currentColor';
		if (!normalizeHex(value) && !NOT_A_COLOR.has(value.toLowerCase())) {
			return `cor em formato não reconhecido: ${value}`;
		}
	}
	return null;
}

/** Hex únicos de fill/stroke, na ordem da primeira aparição. */
export function listColors(svg: string): string[] {
	const colors = new Set<string>();
	for (const value of paintValues(svg)) {
		const hex = normalizeHex(value);
		if (hex) colors.add(hex);
	}
	return [...colors];
}

/** Troca por `currentColor` todo fill/stroke cujo hex está em `tones`. */
export function applyTarget(svg: string, tones: string[]): string {
	const { svg: out, changed } = mapPaints(svg, (value) => {
		const hex = normalizeHex(value);
		return hex && tones.includes(hex) ? 'currentColor' : value;
	});
	if (changed === 0) throw new Error(`nenhum dos tons ${tones.join(', ')} aparece no SVG`);
	return out;
}

/**
 * Checagem independente da troca: qualquer hex em qualquer lugar do SVG que seja um dos `tones`.
 * Pega o que `applyTarget` não alcança (atributo ou CSS fora de fill/stroke).
 */
export function leftoverTones(svg: string, tones: string[]): string[] {
	const found = new Set<string>();
	for (const [token] of svg.matchAll(/#[0-9a-f]{3}(?:[0-9a-f]{3})?\b/gi)) {
		const hex = normalizeHex(token);
		if (hex && tones.includes(hex)) found.add(hex);
	}
	return [...found];
}
