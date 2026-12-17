import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildSheet } from './folha.ts';

test('folha', () => {
	const html = buildSheet([
		{
			id: 'internacional',
			name: '<b>Inter</b>',
			status: 'pronto',
			original: '<svg/>',
			painted: '<svg/>',
			colors: ['#e30613', '#ffffff'],
			tones: ['#e30613']
		}
	]);
	assert.match(html, /internacional/);
	assert.match(html, /#e30613/);
	assert.match(html, /#ff00ff/);
	assert.match(html, /&lt;b&gt;Inter&lt;\/b&gt;/);
});
