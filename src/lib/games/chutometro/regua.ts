// Desenho da régua da revelação: lado e posição de cada marcador e de cada rótulo, em px a partir do topo.
// Puro, roda no Node (tests/chutometro/regua.test.ts).
import { joinNames } from '#lib/utils/format.ts';
import { formatValue, rulerPercent, toCents } from './rules.ts';
import type { RoundResult } from './types.ts';

export interface ReguaMark {
	key: string;
	value: string;
	names: string;
	kind: 'answer' | 'loser' | 'guess';
	/** Lado do rótulo: alternam de cima para baixo, com a resposta sempre à direita. */
	side: 'left' | 'right';
	/** Centro do marcador na faixa. */
	y: number;
	/** Centro do rótulo ao lado. */
	labelY: number;
}

/** Altura de um rótulo de duas linhas (número e nome), usada até a tela medir a de verdade. */
const LABEL_HEIGHT = 46;
/** Folga mínima entre rótulos do mesmo lado. */
const LABEL_SPACE = 8;
/** Altura da faixa por marcador. */
const ROOM = 40;
/** Margem de cima e de baixo da faixa. */
const PAD = 28;
const MIN_HEIGHT = 240;

/** `labelHeights`: altura medida de cada rótulo, por `key` (nomes compridos quebram linha). */
export function reguaLayout(
	result: RoundResult,
	labelHeights: Readonly<Record<string, number | undefined>> = {}
): { height: number; marks: ReguaMark[] } {
	// Chutes iguais (em centavos, como nas regras) viram um marcador só.
	const groups = new Map<number, { amount: number; names: string[]; lost: boolean }>();
	for (const entry of result.entries) {
		if (entry.guess === null) continue;
		const cents = toCents(entry.guess);
		const group = groups.get(cents) ?? { amount: entry.guess, names: [], lost: false };
		group.names.push(entry.name);
		group.lost ||= entry.lostLife;
		groups.set(cents, group);
	}

	// De cima para baixo, do maior para o menor; no empate, a resposta primeiro (sort é estável).
	const rows = [
		{ key: 'answer', amount: result.answer, names: ['Resposta'], kind: 'answer' as const },
		...[...groups].map(([cents, group]) => ({
			key: String(cents),
			amount: group.amount,
			names: group.names,
			kind: group.lost ? ('loser' as const) : ('guess' as const)
		}))
	].sort((a, b) => toCents(b.amount) - toCents(a.amount));
	const answerIndex = rows.findIndex((row) => row.kind === 'answer');

	const marks = rows.map((row, i): ReguaMark => ({
		key: row.key,
		// Sem a unidade, que não cabe em meia largura e está no card da resposta.
		value: formatValue(row.amount),
		names: joinNames(row.names),
		kind: row.kind,
		side: (i - answerIndex) % 2 === 0 ? 'right' : 'left',
		y: 0,
		labelY: 0
	}));

	const heightOf = (mark: ReguaMark) => labelHeights[mark.key] ?? LABEL_HEIGHT;
	const columns = (['left', 'right'] as const).map((side) => marks.filter((m) => m.side === side));
	const height = Math.max(
		MIN_HEIGHT,
		marks.length * ROOM + 2 * PAD,
		...columns.map((column) => column.reduce((sum, m) => sum + heightOf(m) + LABEL_SPACE, 0))
	);

	const percent = rulerPercent(
		rows.map((row) => row.amount),
		result.answer
	);
	rows.forEach((row, i) => {
		const mark = marks[i];
		if (mark) mark.y = PAD + ((100 - percent(row.amount)) / 100) * (height - 2 * PAD);
	});

	for (const column of columns) {
		// Cada rótulo na altura do seu marcador, ou logo abaixo do anterior…
		let top = 0;
		for (const mark of column) {
			const half = heightOf(mark) / 2;
			mark.labelY = Math.max(mark.y, top + half);
			top = mark.labelY + half + LABEL_SPACE;
		}
		// …e, se passar do fim, o bloco de baixo sobe. Sempre cabe: `height` considera a soma da coluna.
		let bottom = height;
		for (const mark of [...column].reverse()) {
			const half = heightOf(mark) / 2;
			mark.labelY = Math.min(mark.labelY, bottom - half);
			bottom = mark.labelY - half - LABEL_SPACE;
		}
	}
	return { height, marks };
}
