import { isChromatic } from './cores.ts';

export type SheetStatus = 'pronto' | 'pendente' | 'fora' | 'recusado' | 'erro';

/** Uma figura na folha de conferência. */
export interface SheetItem {
	id: string;
	name: string;
	status: SheetStatus;
	message?: string;
	/** SVG normalizado, como veio. */
	original?: string;
	/** SVG com a região-alvo em currentColor (a folha pinta de magenta). */
	painted?: string;
	colors: string[];
	tones: string[];
}

const STATUS_ORDER: SheetStatus[] = ['pronto', 'pendente', 'fora', 'recusado', 'erro'];

function escapeHtml(text: string): string {
	return text
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;');
}

function colorRow(color: string, tones: string[]): string {
	const chromatic = isChromatic(color) ? '<span class="tag">cromática</span>' : '';
	const target = tones.includes(color) ? '<span class="tag alvo">alvo</span>' : '';
	return `<li><span class="sw" style="background:${color}"></span><code>${color}</code>
		<span class="area" data-color="${color}">…</span>${chromatic}${target}</li>`;
}

function card(item: SheetItem): string {
	const message = item.message ? `<p class="msg">${escapeHtml(item.message)}</p>` : '';
	const original = item.original
		? `<figure><div class="crest" data-original>${item.original}</div><figcaption>original</figcaption></figure>`
		: '';
	const painted = item.painted
		? `<figure><div class="crest" style="color:#ff00ff">${item.painted}</div><figcaption>alvo em magenta</figcaption></figure>`
		: '';
	return `<section class="card ${item.status}" id="${escapeHtml(item.id)}">
	<h2>${escapeHtml(item.name)} <small>${escapeHtml(item.id)}</small> <span class="status">${item.status}</span></h2>
	${message}
	<div class="pair">${original}${painted}</div>
	<ul class="colors">${item.colors.map((c) => colorRow(c, item.tones)).join('')}</ul>
</section>`;
}

// Roda no navegador: rasteriza o original e calcula a % da área opaca de cada cor listada.
const AREA_SCRIPT = `
for (const card of document.querySelectorAll('.card')) {
	const svg = card.querySelector('[data-original] svg');
	const cells = [...card.querySelectorAll('.area')];
	if (!svg || cells.length === 0) continue;
	const size = 240;
	const clone = svg.cloneNode(true);
	clone.setAttribute('width', size);
	clone.setAttribute('height', size);
	const img = new Image();
	img.onload = () => {
		const canvas = document.createElement('canvas');
		canvas.width = canvas.height = size;
		const ctx = canvas.getContext('2d');
		ctx.drawImage(img, 0, 0, size, size);
		const px = ctx.getImageData(0, 0, size, size).data;
		const rgb = cells.map((cell) => {
			const hex = cell.dataset.color;
			return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
		});
		const counts = cells.map(() => 0);
		let opaque = 0;
		for (let i = 0; i < px.length; i += 4) {
			if (px[i + 3] < 128) continue;
			opaque++;
			let best = -1, bestDist = 60;
			rgb.forEach(([r, g, b], k) => {
				const d = Math.hypot(px[i] - r, px[i + 1] - g, px[i + 2] - b);
				if (d <= bestDist) { best = k; bestDist = d; }
			});
			if (best >= 0) counts[best]++;
		}
		cells.forEach((cell, k) => {
			cell.textContent = opaque ? (100 * counts[k] / opaque).toFixed(1) + '%' : '0%';
		});
	};
	img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(clone));
}
`;

/** Página HTML autocontida para conferir recortes e escolher a cor-alvo de cada figura. */
export function buildSheet(title: string, items: SheetItem[]): string {
	const summary = STATUS_ORDER.map(
		(status) => `${status}: ${items.filter((item) => item.status === status).length}`
	).join(' · ');
	return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<title>${escapeHtml(title)}: conferência</title>
<style>
	body { margin: 24px; font: 15px/1.4 system-ui, sans-serif; background: #f4f4f0; color: #111; }
	h1 { margin: 0 0 4px; }
	.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(330px, 1fr)); gap: 16px; margin-top: 16px; }
	.card { background: #fff; border: 3px solid #111; border-radius: 8px; padding: 12px; }
	.card.pendente { background: #fff7d6; }
	.card.fora { background: #eee; }
	.card.recusado, .card.erro { background: #ffe1da; }
	h2 { margin: 0 0 8px; font-size: 18px; }
	h2 small { font-weight: 400; color: #4d4d4d; }
	.status { float: right; font-size: 13px; border: 2px solid #111; border-radius: 999px; padding: 0 8px; }
	.msg { margin: 0 0 8px; font-weight: 700; }
	.pair { display: flex; gap: 12px; }
	figure { margin: 0; text-align: center; font-size: 12px; }
	.crest { width: 140px; height: 140px; background: repeating-conic-gradient(#ddd 0 25%, #fff 0 50%) 0 0 / 16px 16px; }
	.crest svg { width: 100%; height: 100%; }
	.colors { list-style: none; margin: 8px 0 0; padding: 0; font-size: 13px; }
	.colors li { display: flex; align-items: center; gap: 6px; margin: 2px 0; }
	.sw { width: 18px; height: 18px; border: 1px solid #111; flex: none; }
	.area { min-width: 48px; text-align: right; }
	.tag { border: 1px solid #111; border-radius: 4px; padding: 0 4px; font-size: 11px; }
	.tag.alvo { background: #ff00ff; }
</style>
</head>
<body>
<h1>${escapeHtml(title)}: conferência</h1>
<p>${summary}</p>
<div class="grid">
${items.map(card).join('\n')}
</div>
<script>${AREA_SCRIPT}</script>
</body>
</html>
`;
}
