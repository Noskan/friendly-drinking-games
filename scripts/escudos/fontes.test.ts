import assert from 'node:assert/strict';
import { test } from 'node:test';
import { expandSource, validateSources } from './fontes.ts';

const ok = {
	id: 'internacional',
	name: 'Internacional',
	file: 'File:Escudo do Sport Club Internacional.svg',
	tones: ['#E30613']
};

test('aceita e normaliza', () => assert.deepEqual(validateSources([ok])[0]?.tones, ['#e30613']));

test('id duplicado', () => assert.throws(() => validateSources([ok, ok]), /duplicado/));

test('arquivo sem .svg', () =>
	assert.throws(() => validateSources([{ ...ok, file: 'File:X.png' }]), /internacional/));

test('excluded com tons', () =>
	assert.throws(() => validateSources([{ ...ok, excluded: 'só preto e branco' }])));

test('hex inválido', () => assert.throws(() => validateSources([{ ...ok, tones: ['vermelho'] }])));

const brasil = {
	id: 'brasil',
	name: 'Brasil',
	file: 'File:Flag of Brazil.svg',
	variants: [
		{ id: 'verde', tones: ['#009440'] },
		{ id: 'amarelo', tones: ['#FFCB00'], target: '#FFCC00' }
	]
};

const expand = (data: unknown) => validateSources([data]).flatMap(expandSource);

test('variants vira uma figura por cor, do mesmo grupo e com o nome do país', () =>
	assert.deepEqual(expand(brasil), [
		{ id: 'brasil-verde', name: 'Brasil', group: 'brasil', tones: ['#009440'] },
		{ id: 'brasil-amarelo', name: 'Brasil', group: 'brasil', tones: ['#ffcb00'], target: '#ffcc00' }
	]));

test('sem variants, a fonte é a própria figura, sem grupo', () =>
	assert.deepEqual(expand(ok), [{ id: 'internacional', name: 'Internacional', tones: ['#e30613'] }]));

test('variants não convive com tones, target nem excluded', () => {
	for (const extra of [{ tones: [] }, { target: '#009440' }, { excluded: 'motivo' }]) {
		assert.throws(() => validateSources([{ ...brasil, ...extra }]), /brasil: variants não pode/);
	}
});

test('variants vazia, sem tons, com id repetido ou inválido', () => {
	const withVariants = (variants: unknown) => () => validateSources([{ ...brasil, variants }]);
	assert.throws(withVariants([]), /brasil: variants/);
	assert.throws(withVariants(['verde']), /brasil: variants/);
	assert.throws(withVariants([{ id: 'verde', tones: [] }]), /verde.*sem tones/);
	assert.throws(withVariants([{ id: 'Verde', tones: ['#009440'] }]), /kebab-case/);
	assert.throws(
		withVariants([
			{ id: 'verde', tones: ['#009440'] },
			{ id: 'verde', tones: ['#ffcb00'] }
		]),
		/verde.*duplicad/
	);
});

test('o mesmo tom não pode ser alvo de duas cores', () =>
	assert.throws(
		() =>
			validateSources([
				{
					...brasil,
					variants: [
						{ id: 'verde', tones: ['#009440'] },
						{ id: 'amarelo', tones: ['#009440'] }
					]
				}
			]),
		/#009440/
	));
