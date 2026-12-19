import assert from 'node:assert/strict';
import { test } from 'node:test';
import rawData from '#lib/games/cao/data.json' with { type: 'json' };
import {
	FOOL_POINTS,
	MAX_BLUFF_LENGTH,
	TRUTH_POINTS,
	buildRoundResult,
	buildVotingOptions,
	drawPrompt,
	formatBluff,
	matchesTruth,
	normalizeText,
	scoreEntries,
	stripLeadingArticle,
	validateCaoData
} from '#lib/games/cao/rules.ts';
import type { CaoPrompt } from '#lib/games/cao/types.ts';
import { createSeededRng } from '#lib/utils/seeded.ts';

test('data.json do Caô passa pela validação sem erros', () => {
	const data = validateCaoData(rawData);
	assert.equal(data.categories.length, 6);
	assert.ok(data.prompts.length >= 60);
});

test('normalizeText e stripLeadingArticle ignoram acento, caixa, pontuação e artigo inicial', () => {
	assert.equal(normalizeText('  Corações!  '), 'coracoes');
	assert.equal(normalizeText('Porquinho-da-índia.'), 'porquinho da india');
	assert.equal(stripLeadingArticle(normalizeText('Um elefante')), 'elefante');
	assert.equal(stripLeadingArticle(normalizeText('O unicórnio')), 'unicornio');
});

test('formatBluff limpa espaços, tira ponto final, limita tamanho e capitaliza sem quebrar camelCase', () => {
	assert.equal(formatBluff('  queijo   parmesão. '), 'Queijo parmesão');
	assert.equal(formatBluff('iPhone 15...'), 'iPhone 15');
	assert.equal(formatBluff('   ...  '), '');
	assert.equal(formatBluff('a'.repeat(100)).length, MAX_BLUFF_LENGTH);
});

test('matchesTruth reconhece resposta exata, artigo, acentos e aliases', () => {
	const prompt = {
		answer: 'O unicórnio',
		aliases: ['cavalo com chifre']
	};
	assert.equal(matchesTruth('unicornio', prompt), true);
	assert.equal(matchesTruth('O Unicórnio.', prompt), true);
	assert.equal(matchesTruth('um cavalo com chifre!', prompt), true);
	assert.equal(matchesTruth('Ovelha-negra', prompt), false);
	assert.equal(matchesTruth('   ', prompt), false);
});

test('buildVotingOptions agrupa caôs iguais, embaralha e usa ids opacos', () => {
	const options = buildVotingOptions(
		'Cubo',
		{ a: 'Triângulo', b: 'triangulo.', c: 'Estrela' },
		createSeededRng(12)
	);
	assert.equal(options.length, 3);
	assert.deepEqual(
		options.map((o) => o.id),
		['o0', 'o1', 'o2']
	);
	const truth = options.find((o) => o.isTruth);
	assert.equal(truth?.text, 'Cubo');
	assert.deepEqual(truth?.authors, []);

	const merged = options.find((o) => o.text === 'Triângulo');
	assert.deepEqual(merged?.authors, ['a', 'b']);
});

test('buildRoundResult dá +2 pela verdade e +1 por vítima (inclusive em caô agrupado)', () => {
	const options = [
		{ id: 'o0', text: 'Estrela', isTruth: false, authors: ['c'] },
		{ id: 'o1', text: 'Cubo', isTruth: true, authors: [] },
		{ id: 'o2', text: 'Triângulo', isTruth: false, authors: ['a', 'b'] }
	];
	const players = [
		{ id: 'a', name: 'Ana' },
		{ id: 'b', name: 'Beto' },
		{ id: 'c', name: 'Caio' },
		{ id: 'd', name: 'Dani' }
	];
	// Ana acerta verdade (+2) e engana Caio e Dani com Triângulo (+2) -> 4 pts
	// Beto vota em Estrela (0) mas co-escreveu Triângulo (+2) -> 2 pts
	// Caio vota em Triângulo (0) e enganou Beto com Estrela (+1) -> 1 pt
	// Dani vota em Triângulo (0) -> 0 pts
	const result = buildRoundResult(
		{ answer: 'Cubo', note: 'Não rola.' },
		options,
		{ a: 'o1', b: 'o0', c: 'o2', d: 'o2' },
		players
	);

	assert.equal(result.options[0]?.isTruth, true);
	assert.equal(result.options[1]?.id, 'o2'); // 2 vítimas antes de 1 vítima
	assert.equal(result.options[1]?.foolPoints, 2 * FOOL_POINTS);

	const gainById = new Map(result.gains.map((g) => [g.id, g]));
	assert.equal(gainById.get('a')?.points, TRUTH_POINTS + 2 * FOOL_POINTS);
	assert.equal(gainById.get('a')?.foundTruth, true);
	assert.equal(gainById.get('a')?.fooledCount, 2);
	assert.equal(gainById.get('b')?.points, 2 * FOOL_POINTS);
	assert.equal(gainById.get('c')?.points, FOOL_POINTS);
	assert.equal(gainById.get('d')?.points, 0);
});

test('drawPrompt não repete usados, evita mesma categoria seguida e recomeça ao acabar', () => {
	const prompts: CaoPrompt[] = [
		{ id: 'p1', category: 'a', prompt: 'Um ____.', answer: 'A' },
		{ id: 'p2', category: 'a', prompt: 'Dois ____.', answer: 'B' },
		{ id: 'p3', category: 'b', prompt: 'Três ____.', answer: 'C' }
	];
	const rng = createSeededRng(3);

	const first = drawPrompt(prompts, [], 'a', rng);
	assert.equal(first.prompt.id, 'p3');
	assert.equal(first.restarted, false);

	const second = drawPrompt(prompts, first.used, first.lastCategory, rng);
	assert.equal(second.prompt.category, 'a');

	const third = drawPrompt(prompts, second.used, second.lastCategory, rng);
	assert.equal(third.used.length, 3);
	assert.equal(third.restarted, false);

	const fourth = drawPrompt(prompts, third.used, third.lastCategory, rng);
	assert.equal(fourth.restarted, true);
	assert.equal(fourth.used.length, 1);
});

test('scoreEntries converte jogadores pro formato do FinalScoreboard', () => {
	assert.deepEqual(
		scoreEntries([
			{ id: 'a', name: 'Ana', score: 8, left: false },
			{ id: 'b', name: 'Beto', score: 3, left: true }
		]),
		[
			{ name: 'Ana', score: 8 },
			{ name: 'Beto', score: 3 }
		]
	);
});
