// O mesmo escudo aparece mais de uma vez na página (par "Era essa / Você fez", resumo, troca de tela).
// SVG inline com ids repetidos faz `url(#id)` apontar para a cópia errada, então cada instância ganha
// um sufixo próprio nos ids e nas referências.

const ID_ATTR = /\sid="([^"]+)"/g;
const REFERENCE = /(url\(#|href="#)([^)"]+)/g;

export function uniqueSvgIds(svg: string, suffix: string): string {
	const ids = new Set([...svg.matchAll(ID_ATTR)].map((m) => m[1]));
	if (ids.size === 0) return svg;
	return svg
		.replace(ID_ATTR, (match, id: string) => match.replace(`"${id}"`, `"${id}-${suffix}"`))
		.replace(REFERENCE, (match, start: string, id: string) => (ids.has(id) ? `${start}${id}-${suffix}` : match));
}
