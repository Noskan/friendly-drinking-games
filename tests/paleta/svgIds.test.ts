import assert from 'node:assert/strict';
import { test } from 'node:test';
import { uniqueSvgIds } from '#lib/games/paleta/svgIds.ts';

test('ids e referências ganham o sufixo', () => {
	const svg =
		'<svg><defs><clipPath id="sp-a"><path d="M0"/></clipPath></defs>' +
		'<path clip-path="url(#sp-a)"/><use href="#sp-a"/><use xlink:href="#sp-a"/></svg>';
	assert.equal(
		uniqueSvgIds(svg, 'x1'),
		'<svg><defs><clipPath id="sp-a-x1"><path d="M0"/></clipPath></defs>' +
			'<path clip-path="url(#sp-a-x1)"/><use href="#sp-a-x1"/><use xlink:href="#sp-a-x1"/></svg>'
	);
});

test('SVG sem id volta igual', () => {
	const svg = '<svg><path fill="currentColor" d="M0"/></svg>';
	assert.equal(uniqueSvgIds(svg, 'x1'), svg);
});

test('id que é prefixo de outro não estraga o outro', () => {
	const svg = '<svg><g id="a"/><g id="ab"/><use href="#a"/><use href="#ab"/><path clip-path="url(#ab)"/></svg>';
	assert.equal(
		uniqueSvgIds(svg, 's'),
		'<svg><g id="a-s"/><g id="ab-s"/><use href="#a-s"/><use href="#ab-s"/><path clip-path="url(#ab-s)"/></svg>'
	);
});
