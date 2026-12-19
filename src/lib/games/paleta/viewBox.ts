/** Largura ÷ altura do `viewBox` da raiz do SVG, ou `null` se não der para saber. */
export function viewBoxRatio(svg: string): number | null {
	const viewBox = /<svg\b[^>]*\sviewBox="([^"]*)"/.exec(svg)?.[1];
	const [, , width, height] = (viewBox ?? '').trim().split(/[\s,]+/).map(Number);
	return width && height && width > 0 && height > 0 ? width / height : null;
}
