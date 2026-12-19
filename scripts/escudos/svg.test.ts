import assert from 'node:assert/strict';
import { test } from 'node:test';
import { applyTarget, leftoverTones, listColors, normalizeSvg, rejectionReason } from './svg.ts';

test('normaliza notações', () => {
	const input = `<svg width="100" height="100" viewBox="0 0 10 10"><style>.a{fill:red}</style>
		<rect class="a" width="5" height="5"/>
		<circle cx="7" cy="7" r="2" fill="#F00" stroke="rgb(0,0,255)"/>
		<path d="M0 0h1v1z" style="fill:#E30613"/></svg>`;
	const out = normalizeSvg(input, 'x');
	assert.deepEqual(listColors(out).sort(), ['#0000ff', '#e30613', '#ff0000']);
	assert.doesNotMatch(out, /width="100"/);
	assert.equal(rejectionReason(out), null);
});

test('prefixa ids', () => {
	const input = `<svg viewBox="0 0 10 10"><clipPath id="a"><rect width="5" height="5"/></clipPath>
		<rect clip-path="url(#a)" width="10" height="10" fill="#ff0000"/></svg>`;
	const inter = normalizeSvg(input, 'inter');
	const gremio = normalizeSvg(input, 'gremio');
	assert.match(inter, /id="inter-/);
	assert.match(gremio, /id="gremio-/);
	assert.equal(rejectionReason(inter), null);
});

test('recusa gradiente', () => {
	const input = `<svg viewBox="0 0 10 10"><linearGradient id="g"><stop offset="0" stop-color="#f00"/>
		<stop offset="1" stop-color="#00f"/></linearGradient><rect width="10" height="10" fill="url(#g)"/></svg>`;
	assert.match(rejectionReason(normalizeSvg(input, 'x')) ?? '', /linearGradient|url/);
});

test('troca alvo em fill, stroke e grupo', () => {
	const input = `<svg viewBox="0 0 10 10"><g fill="#ff0000"><rect width="5" height="5"/>
		<rect x="5" width="5" height="5"/></g>
		<circle cx="5" cy="5" r="2" fill="none" stroke="#ff0000"/>
		<rect y="8" width="2" height="2" fill="#0000ff"/></svg>`;
	const out = applyTarget(normalizeSvg(input, 't'), ['#ff0000']);
	assert.deepEqual(listColors(out), ['#0000ff']);
	assert.match(out, /currentColor/);
});

test('falha se tom não aparece', () => {
	const svg = normalizeSvg(
		'<svg viewBox="0 0 1 1"><rect width="1" height="1" fill="#0000ff"/></svg>',
		'x'
	);
	assert.throws(() => applyTarget(svg, ['#00ff00']), /nenhum/);
});

test('remove scripts e handlers', () => {
	const input = `<svg viewBox="0 0 1 1" onload="alert(1)"><script>alert(1)</script>
		<rect width="1" height="1" fill="#0000ff" onclick="alert(2)"/></svg>`;
	assert.doesNotMatch(normalizeSvg(input, 'x'), /script|onload|onclick|alert/);
});

test('classe usada em vários elementos', () => {
	const input = `<svg viewBox="0 0 10 10"><style>.a{fill:#E5050F}.b{fill:#fff;stroke:#E5050F}</style>
		<rect class="a" width="5" height="5"/><rect class="a" x="5" width="5" height="5"/>
		<circle class="b" cx="5" cy="5" r="2"/><circle class="b" cx="2" cy="2" r="1"/></svg>`;
	const out = normalizeSvg(input, 'x');
	assert.equal(rejectionReason(out), null);
	assert.deepEqual(listColors(out).sort(), ['#e5050f', '#ffffff']);
});

test('recusa elemento fora da lista (set com javascript)', () => {
	const input = `<svg viewBox="0 0 1 1"><a><set attributeName="href" to="javascript:alert(1)"/>
		<rect width="1" height="1" fill="#f00"/></a></svg>`;
	assert.match(rejectionReason(normalizeSvg(input, 'x')) ?? '', /<(a|set)>/);
});

test('recusa foreignObject', () => {
	const input = `<svg viewBox="0 0 1 1"><foreignObject width="1" height="1"><img src="https://x/y.png"/></foreignObject>
		<rect width="1" height="1" fill="#f00"/></svg>`;
	assert.match(rejectionReason(normalizeSvg(input, 'x')) ?? '', /foreignObject/);
});

test('recusa href externo', () => {
	const input = `<svg viewBox="0 0 1 1" xmlns:xlink="http://www.w3.org/1999/xlink"><use xlink:href="https://x/y.svg#a"/>
		<rect width="1" height="1" fill="#f00"/></svg>`;
	assert.match(rejectionReason(normalizeSvg(input, 'x')) ?? '', /href/);
});

test('recusa currentColor e color que já vêm no original', () => {
	const solo = '<svg viewBox="0 0 1 1"><rect width="1" height="1" fill="currentColor"/></svg>';
	const withColor = `<svg viewBox="0 0 2 1"><g color="#ff0000"><rect width="1" height="1" fill="currentColor"/>
		<rect x="1" width="1" height="1" fill="#0000ff"/></g></svg>`;
	assert.match(rejectionReason(normalizeSvg(solo, 'x')) ?? '', /currentColor/);
	assert.notEqual(rejectionReason(normalizeSvg(withColor, 'x')), null);
});

test('leftoverTones acha tom fora de fill/stroke', () => {
	const svg = '<svg viewBox="0 0 1 1"><rect fill="currentColor" stop-color="#FF0000"/></svg>';
	assert.deepEqual(leftoverTones(svg, ['#ff0000']), ['#ff0000']);
	assert.deepEqual(leftoverTones('<svg><rect fill="currentColor"/></svg>', ['#ff0000']), []);
});

test('desenho esticado pela raiz (preserveAspectRatio="none") vira viewBox na proporção final', () => {
	const out = normalizeSvg(
		`<svg width="1400" height="550" viewBox="-5 0 75 18" preserveAspectRatio="none">
			<path d="M-5 0H70V18H-5z" fill="#8a1538"/></svg>`,
		'catar'
	);
	assert.match(out, /viewBox="0 0 1400 550"/);
	assert.doesNotMatch(out, /preserveAspectRatio/);
	assert.match(out, /d="M0 0h1400v550H0z"/);
	assert.equal(rejectionReason(out), null);
});

test('recusa esticado sem largura e altura: não dá para saber a proporção', () => {
	const out = normalizeSvg(
		'<svg viewBox="0 0 75 18" preserveAspectRatio="none"><path d="M0 0h75v18H0z" fill="#8a1538"/></svg>',
		'x'
	);
	assert.match(rejectionReason(out) ?? '', /preserveAspectRatio/);
});
