import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pageUrlOf, urlMeta } from './endereco.ts';

const RAW = 'https://raw.githubusercontent.com/PokeAPI/sprites/abc123/sprites/pokemon/other/dream-world/25.svg';

test('arquivo cru do GitHub aponta para a página no repositório', () =>
	assert.equal(
		pageUrlOf(RAW),
		'https://github.com/PokeAPI/sprites/blob/abc123/sprites/pokemon/other/dream-world/25.svg'
	));

test('outro endereço fica como está', () =>
	assert.equal(pageUrlOf('https://example.org/a.svg'), 'https://example.org/a.svg'));

test('meta de fonte por url: endereço no lugar do título, sha1 do conteúdo e crédito da coleção', () => {
	const meta = urlMeta(
		RAW,
		new TextEncoder().encode('abc'),
		{ license: 'Licença X', author: 'Fulano' },
		new Date('2026-12-20T12:00:00Z')
	);
	assert.deepEqual(meta, {
		file: RAW,
		url: RAW,
		pageUrl: 'https://github.com/PokeAPI/sprites/blob/abc123/sprites/pokemon/other/dream-world/25.svg',
		sha1: 'a9993e364706816aba3e25717850c26c9cd0d89d',
		timestamp: '2026-12-20T12:00:00.000Z',
		license: 'Licença X',
		author: 'Fulano'
	});
});
