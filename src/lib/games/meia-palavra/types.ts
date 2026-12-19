import type { SurfaceColor } from '#lib/types.ts';

/** Cores aceitas para categorias (sem branco nem laranja, que no tema significa erro). */
export type MeiaPalavraCategoryColor = Exclude<SurfaceColor, 'white' | 'orange'>;

export interface MeiaPalavraCategory {
	id: string;
	name: string;
	color: MeiaPalavraCategoryColor;
}

export interface MeiaPalavraPhrase {
	/** Identificador estável, kebab-case. Fica salvo no navegador: nunca mude o id de uma frase publicada. */
	id: string;
	category: string;
	/** O começo que aparece na tela. Corte cedo: a resposta tem de ser um pedaço de verdade. */
	start: string;
	answer: string;
	/** Outras respostas certas que a comparação aproximada não pegaria sozinha. */
	accept?: string[];
	/** De onde vem (filme, música, autor). Só aparece na revelação. */
	source?: string;
}

export interface MeiaPalavraData {
	categories: MeiaPalavraCategory[];
	phrases: MeiaPalavraPhrase[];
}

/** Forma que o TypeScript infere do JSON (cor ainda é string). */
export interface MeiaPalavraRawData {
	categories: { id: string; name: string; color: string }[];
	phrases: MeiaPalavraPhrase[];
}

/** Resposta enviada. O estado guarda na ordem de chegada. */
export interface MeiaPalavraAnswer {
	/** Id do lugar na sala. */
	id: string;
	text: string;
	/** Chegou antes do prazo e foi a pessoa que enviou: concorre ao extra de primeiro. */
	onTime: boolean;
	/** O app aceitou. */
	matched: boolean;
	/** Vale agora: começa igual a `matched`, e o anfitrião pode mudar. */
	correct: boolean;
}
