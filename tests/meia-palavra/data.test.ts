import assert from 'node:assert/strict';
import { test } from 'node:test';
import rawData from '#lib/games/meia-palavra/data.json' with { type: 'json' };
import { matchesAnswer } from '#lib/games/meia-palavra/match.ts';
import { validateMeiaPalavraData } from '#lib/games/meia-palavra/rules.ts';

const data = validateMeiaPalavraData(rawData);

test('frases: 9 categorias, cada uma com pelo menos 18', () => {
	assert.equal(data.categories.length, 9);
	for (const c of data.categories) {
		const count = data.phrases.filter((p) => p.category === c.id).length;
		assert.ok(count >= 18, `${c.name}: ${count}`);
	}
});

test('frases: valem a resposta, cada variante e a frase inteira', () => {
	for (const p of data.phrases) {
		for (const text of [p.answer, ...(p.accept ?? []), `${p.start} ${p.answer}`]) {
			assert.ok(matchesAnswer(text, p), `${p.id}: "${text}"`);
		}
	}
});

test('frases: a resposta de uma nunca vale para outra', () => {
	for (const p of data.phrases) {
		for (const other of data.phrases) {
			if (other !== p) assert.equal(matchesAnswer(other.answer, p), false, `"${other.answer}" vale em ${p.id}`);
		}
	}
});
