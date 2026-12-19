<script lang="ts">
	import { joinNames } from '#lib/utils/format.ts';
	import { formatValue, rulerPercent, toCents } from './rules.ts';
	import type { RoundResult } from './types.ts';

	interface Props {
		result: RoundResult;
	}

	let { result }: Props = $props();

	/** Distância mínima entre rótulos do mesmo lado (px): um rótulo de duas linhas com folga. */
	const GAP = 54;
	/** Altura da faixa por marcador (px). Mais que GAP / 2, então os rótulos de cada lado sempre cabem. */
	const ROOM = 40;
	/** Margem de cima e de baixo da faixa (px). */
	const PAD = 28;
	/** Do centro da faixa até o começo e o fim do risco que leva ao rótulo (px). */
	const LEADER_START = 14;
	const LEADER_END = 32;

	interface Mark {
		key: string;
		value: string;
		names: string;
		kind: 'answer' | 'loser' | 'guess';
		/** Lado do rótulo: alternam de cima para baixo. */
		side: 'left' | 'right';
		/** Posição do marcador na faixa e do rótulo ao lado (px a partir do topo). */
		y: number;
		labelY: number;
	}

	const layout = $derived.by(() => {
		// Chutes iguais (em centavos, como nas regras) viram um marcador só.
		const groups = new Map<number, { value: number; names: string[]; lost: boolean }>();
		for (const entry of result.entries) {
			if (entry.guess === null) continue;
			const key = toCents(entry.guess);
			const group = groups.get(key) ?? { value: entry.guess, names: [], lost: false };
			group.names.push(entry.name);
			group.lost ||= entry.lostLife;
			groups.set(key, group);
		}

		const percent = rulerPercent(
			[...groups.values()].map((g) => g.value),
			result.answer
		);
		const count = groups.size + 1;
		const height = Math.max(240, count * ROOM + 2 * PAD);
		// Maior valor no topo.
		const yOf = (value: number) => PAD + ((100 - percent(value)) / 100) * (height - 2 * PAD);

		const marks: Mark[] = [
			{
				key: 'answer',
				value: formatValue(result.answer),
				names: 'Resposta',
				kind: 'answer',
				side: 'right',
				y: yOf(result.answer),
				labelY: 0
			},
			...[...groups.entries()].map(([key, g]): Mark => ({
				key: String(key),
				// Sem a unidade, que não cabe em meia largura e está no card da resposta e na lista.
				value: formatValue(g.value),
				names: joinNames(g.names),
				kind: g.lost ? 'loser' : 'guess',
				side: 'right',
				y: yOf(g.value),
				labelY: 0
			}))
		];
		// De cima para baixo; no empate de posição, a resposta primeiro.
		marks.sort((a, b) => a.y - b.y || (a.kind === 'answer' ? -1 : b.kind === 'answer' ? 1 : 0));

		// Lados alternados a partir da resposta, que fica sempre à direita.
		const answerIndex = marks.findIndex((mark) => mark.kind === 'answer');
		marks.forEach((mark, i) => (mark.side = (i - answerIndex) % 2 === 0 ? 'right' : 'left'));

		// Rótulos de cada lado: pelo menos GAP abaixo do anterior; se passar do fim, sobe o bloco de baixo.
		for (const side of ['left', 'right']) {
			const column = marks.filter((mark) => mark.side === side);
			let previous = -Infinity;
			for (const mark of column) {
				mark.labelY = Math.max(mark.y, previous + GAP);
				previous = mark.labelY;
			}
			let next = height - PAD + GAP;
			// filter já devolveu uma cópia, então reverse() não mexe em marks.
			for (const mark of column.reverse()) {
				mark.labelY = Math.min(mark.labelY, next - GAP);
				next = mark.labelY;
			}
		}
		return { height, marks };
	});
</script>

<!-- A lista da rodada logo abaixo tem a mesma informação em texto: a régua é só o desenho. -->
<div
	class="regua"
	style:height="{layout.height}px"
	style:--leader-end="{LEADER_END}px"
	aria-hidden="true"
>
	<div class="bar"></div>
	<svg class="leaders" width="1" height={layout.height}>
		{#each layout.marks as mark (mark.key)}
			{@const direction = mark.side === 'right' ? 1 : -1}
			<line
				x1={direction * LEADER_START}
				y1={mark.y}
				x2={direction * LEADER_END}
				y2={mark.labelY}
			/>
		{/each}
	</svg>
	{#each layout.marks as mark (mark.key)}
		<span class={['tick', mark.kind, mark.side]} style:top="{mark.y}px"></span>
		<span class={['label', mark.kind, mark.side]} style:top="{mark.labelY}px">
			<b>{mark.value}</b>
			<span class="names">{mark.names}</span>
		</span>
	{/each}
</div>

<style>
	/* Faixa no meio, rótulos dos dois lados. Medidas em px, como as posições calculadas acima. */
	.regua {
		--bar-width: 16px;
		position: relative;
		width: 100%;
	}

	.bar {
		position: absolute;
		top: 0;
		bottom: 0;
		left: calc(50% - var(--bar-width) / 2);
		width: var(--bar-width);
		background: var(--white);
		border: var(--border);
		border-radius: var(--radius-sm);
	}

	.leaders {
		position: absolute;
		top: 0;
		left: 50%;
		overflow: visible;
	}

	.leaders line {
		stroke: var(--ink);
		stroke-width: 2;
	}

	/* Marcador: risco preto que atravessa a faixa e sai para o lado do rótulo; a resposta é um quadrado
	   verde maior. */
	.tick {
		position: absolute;
		width: calc(var(--bar-width) + 8px);
		height: 4px;
		background: var(--ink);
		transform: translateY(-50%);
	}

	.tick.right {
		left: calc(50% - var(--bar-width) / 2);
	}

	.tick.left {
		right: calc(50% - var(--bar-width) / 2);
	}

	.tick.answer {
		left: calc(50% - var(--bar-width) / 2 - 6px);
		width: calc(var(--bar-width) + 12px);
		height: calc(var(--bar-width) + 12px);
		background: var(--teal);
		border: var(--border);
		border-radius: var(--radius-sm);
	}

	.label {
		position: absolute;
		display: flex;
		flex-direction: column;
		max-width: calc(50% - var(--leader-end));
		padding: 0.125rem 0.375rem;
		background: var(--white);
		border: var(--border-thin);
		border-radius: var(--radius-sm);
		font-size: var(--text-sm);
		font-weight: 500;
		line-height: 1.25;
		white-space: nowrap;
		transform: translateY(-50%);
	}

	.label.right {
		left: calc(50% + var(--leader-end));
	}

	.label.left {
		right: calc(50% + var(--leader-end));
		text-align: right;
	}

	.label b,
	.names {
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.label b {
		font-weight: 700;
		font-variant-numeric: tabular-nums;
	}

	.label.answer {
		background: var(--teal);
		font-weight: 700;
	}

	.label.loser {
		background: var(--orange);
		font-weight: 700;
	}
</style>
