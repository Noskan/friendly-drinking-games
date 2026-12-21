/** As provas: reflexo, tempo de cabeça e velocidade. */
export type ProvaKind = 'sinal' | 'cego' | 'metralhadora';

export interface RelampagoPlayer {
	/** Id do lugar na sala. */
	id: string;
	name: string;
	lives: number;
	/** Prova em que saiu (copinhos zerados ou desistência), ou null enquanto está vivo. */
	eliminatedRound: number | null;
	/** Saiu da sala (ou foi tirado) no meio da partida. */
	left: boolean;
}

/** Prova aberta (ou a próxima, se `openedAt` ainda não chegou). */
export interface RelampagoProva {
	/** 1, 2, 3… na partida. */
	index: number;
	kind: ProvaKind;
	/** Hora do servidor em que o anúncio aparece. As outras bordas saem dela (timeline.ts). */
	openedAt: number;
	/** Sinal verde: quanto tempo o "Espere…" dura. 0 nas outras provas. */
	signalMs: number;
	/** Resultado de cada vivo que já mandou: o número da prova, ou null (queimou). */
	results: Record<string, number | null>;
}

/** Linha do resultado de uma prova. */
export interface RelampagoEntry {
	id: string;
	name: string;
	/** Mandou alguma coisa antes de fechar. */
	sent: boolean;
	/** Milissegundos (sinal, cego) ou cliques (metralhadora); null se queimou ou não mandou. */
	value: number | null;
	lost: boolean;
}

export interface RelampagoResult {
	index: number;
	kind: ProvaKind;
	/** Vivos da prova, do melhor para o pior. */
	entries: RelampagoEntry[];
	losers: string[];
}

/** Estado da partida no servidor. Tem de ser JSON puro (sem undefined): é salvo no storage da sala. */
export interface RelampagoState {
	phase: 'playing' | 'end';
	players: RelampagoPlayer[];
	startedAt: number;
	/** Prova aberta ou a próxima; null no fim. */
	prova: RelampagoProva | null;
	/** Última prova fechada. */
	last: RelampagoResult | null;
	/** Provas que faltam no rodízio atual. */
	bag: ProvaKind[];
}

/** `prova` é o número da prova que estava na tela: resultado de outra prova é recusado. */
export type RelampagoAction =
	| { type: 'result'; prova: number; value: number | null }
	/** Aviso automático: o prazo passou, ou todos os vivos mandaram. */
	| { type: 'close'; prova: number };

/** O Relâmpago não tem escolhas de partida. */
export type RelampagoSettings = Record<string, never>;

/** O que um aparelho vê da partida. */
export interface RelampagoView {
	phase: 'playing' | 'end';
	startedAt: number;
	players: (RelampagoPlayer & { sent: boolean })[];
	/** Id de quem vê, ou null se não está na partida. */
	me: string | null;
	/** Sem os resultados: só quem mandou (`players[].sent`) e o meu (`mine`). */
	prova: Omit<RelampagoProva, 'results'> | null;
	/** O que eu mandei na prova aberta (null: ainda não mandei). */
	mine: { value: number | null } | null;
	last: RelampagoResult | null;
}
