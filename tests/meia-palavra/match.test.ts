import assert from 'node:assert/strict';
import { test } from 'node:test';
import { matchesAnswer } from '#lib/games/meia-palavra/match.ts';

const ferreiro = { start: 'Casa de ferreiro,', answer: 'espeto de pau' };
const luke = { start: 'Luke, eu', answer: 'sou o seu pai' };
const jessica = { start: 'Já acabou,', answer: 'Jéssica' };
const penso = { start: 'Penso,', answer: 'logo existo' };
const agua = { start: 'Água mole em pedra dura,', answer: 'tanto bate até que fura' };

const accepts = (typed: string, phrase: Parameters<typeof matchesAnswer>[1]) =>
	assert.equal(matchesAnswer(typed, phrase), true, `devia aceitar "${typed}"`);
const refuses = (typed: string, phrase: Parameters<typeof matchesAnswer>[1]) =>
	assert.equal(matchesAnswer(typed, phrase), false, `devia recusar "${typed}"`);

test('acento, maiúscula, pontuação e artigo não contam', () => {
	accepts('ESPETO DE PAU!', ferreiro);
	accepts('sou seu pai', luke);
	accepts('a jessica?', jessica);
});

test('erro pequeno de digitação passa, resposta diferente não', () => {
	accepts('espeto de pal', ferreiro);
	accepts('esepto de pau', ferreiro);
	accepts('jesica', jessica);
	accepts('tanto bate ate q fura', agua);
	accepts('o espeto é de pau', ferreiro);
	refuses('espeto de aço', ferreiro);
	refuses('pau de espeto', ferreiro);
	refuses('ele usa espeto de pau', ferreiro);
	refuses('sou seu tio', luke);
	refuses('logo desisto', penso);
});

test('começo repetido, inteiro ou só o fim, é ignorado', () => {
	accepts('casa de ferreiro, espeto de pau', ferreiro);
	accepts('Luke, eu sou o seu pai', luke);
	accepts('eu sou seu pai', luke);
	refuses('casa de ferreiro', ferreiro);
});

test('forma falada vale a escrita', () => {
	accepts('nossa rua tá para peixe', { start: 'Olha só,', answer: 'nossa rua está pra peixe' });
	accepts('para cê ver', { start: 'Olha só,', answer: 'pra você ver' });
});

test('variante cadastrada vale', () => {
	const pau = { start: 'Pau que nasce torto', answer: 'nunca se endireita', accept: ['morre torto'] };
	accepts('morre torto', pau);
	accepts('nunca se endireita', pau);
	refuses('cresce torto', { start: pau.start, answer: pau.answer });
});

test('o limite de letras acompanha o tamanho da resposta', () => {
	const of = (answer: string) => ({ start: 'x y z', answer });
	refuses('daxa', of('dado'));
	refuses('dadu', of('dado'));
	accepts('dados', of('dadus'));
	accepts('e ouru', of('é ouro'));
	refuses('e auru', of('é ouro'));
	// 12 letras perdoam 2; 18 perdoam 3; 30 continuam em 3.
	accepts('abcdefghijxx', of('abcdefghijkl'));
	refuses('abcdefghixxx', of('abcdefghijkl'));
	accepts('abcdefghijklmnoxxx', of('abcdefghijklmnopqr'));
	refuses('abcdefghijklmnopqrstuvwxyzxxxx', of('abcdefghijklmnopqrstuvwxyzabcd'));
});

test('resposta sem letra nenhuma nunca vale', () => {
	for (const typed of ['', '   ', '!!!', '🤷', 'o a os']) refuses(typed, ferreiro);
	refuses('🤷', { start: 'Haja', answer: 'fé' });
});
