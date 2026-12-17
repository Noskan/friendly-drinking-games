import assert from 'node:assert/strict';
import { test } from 'node:test';
import { imageInfoUrl, parseImageInfo } from './commons.ts';

const file = 'File:Escudo do Sport Club Internacional.svg';
const info = {
	url: 'https://upload.wikimedia.org/wikipedia/commons/f/f1/Escudo_do_Sport_Club_Internacional.svg',
	descriptionurl: 'https://commons.wikimedia.org/wiki/File:Escudo_do_Sport_Club_Internacional.svg',
	sha1: 'abc',
	timestamp: '2022-08-30T00:00:00Z',
	extmetadata: {
		LicenseShortName: { value: 'Public domain' },
		Artist: { value: '<a href="x">Sport Club Internacional</a>' }
	}
};
const response = { query: { pages: [{ title: file, imageinfo: [info] }] } };

test('lê imageinfo', () =>
	assert.deepEqual(parseImageInfo(response, file), {
		file,
		url: info.url,
		pageUrl: info.descriptionurl,
		sha1: 'abc',
		timestamp: '2022-08-30T00:00:00Z',
		license: 'Public domain',
		author: 'Sport Club Internacional'
	}));

test('url com query string de rastreio', () => {
	const tracked = {
		query: {
			pages: [
				{
					title: file,
					imageinfo: [
						{ ...info, url: `${info.url}?utm_source=commons.wikimedia.org&utm_content=original` }
					]
				}
			]
		}
	};
	assert.equal(parseImageInfo(tracked, file).url, info.url);
});

test('arquivo inexistente', () =>
	assert.throws(
		() => parseImageInfo({ query: { pages: [{ title: 'File:Y.svg', missing: true }] } }, 'File:Y.svg'),
		/não encontrado/
	));

test('url codifica o título', () =>
	assert.match(imageInfoUrl(file), /titles=File%3AEscudo%20do%20Sport/));
