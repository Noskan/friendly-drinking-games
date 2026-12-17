import { optimize } from 'svgo';
import { normalizeHex } from './cores.ts';

/** Valores de fill/stroke que não são cor e podem ficar como estão. */
const NOT_A_COLOR = new Set(['none', 'currentcolor', 'transparent', 'inherit']);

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
 * consegue pintar com uma cor chapada: gradiente, padrão, filtro, máscara, imagem embutida, CSS
 * que o SVGO não converteu e fill/stroke em formato desconhecido.
 */
export function rejectionReason(svg: string): string | null {
	const tag = /<(linearGradient|radialGradient|pattern|filter|mask|image|style)\b/.exec(svg);
	if (tag) return `tem <${tag[1]}>`;
	for (const value of paintValues(svg)) {
		if (value.startsWith('url(')) return `pinta com url(...)`;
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
