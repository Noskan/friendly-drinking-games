<script lang="ts">
	import { formatValue, rulerPercent, toCents } from './rules.ts';
	import type { RoundResult } from './types.ts';

	interface Props {
		result: RoundResult;
		unit?: string;
	}

	let { result, unit }: Props = $props();

	/** Distância mínima entre rótulos (px): um rótulo de uma linha com folga. */
	const GAP = 44;
	/** Margem de cima e de baixo da faixa (px). */
	const PAD = 24;

	interface Mark {
		key: string;
		value: number;
		label: string;
		kind: 'answer' | 'loser' | 'guess';
		/** Posição do marcador na faixa e do rótulo ao lado (px a partir do topo). */
		y: number;
		labelY: number;
	}

	function joinNames(names: string[]): string {
		if (names.length <= 1) return names.join('');
		return `${names.slice(0, -1).join(', ')} e ${names.at(-1)}`;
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
		const height = Math.max(240, count * GAP + 2 * PAD);
		// Maior valor no topo.
		const yOf = (value: number) => PAD + ((100 - percent(value)) / 100) * (height - 2 * PAD);

		const marks: Mark[] = [
			{
				key: 'answer',
				value: result.answer,
				label: `Resposta: ${formatValue(result.answer, unit)}`,
				kind: 'answer',
				y: yOf(result.answer),
				labelY: 0
			},
			...[...groups.entries()].map(([key, g]): Mark => ({
				key: String(key),
				value: g.value,
				// Valor primeiro: com muitos nomes o rótulo é cortado no fim, e os nomes estão na lista abaixo.
				label: `${formatValue(g.value, unit)} · ${joinNames(g.names)}`,
				kind: g.lost ? 'loser' : 'guess',
				y: yOf(g.value),
				labelY: 0
			}))
		];
		// De cima para baixo; no empate de posição, a resposta primeiro.
		marks.sort((a, b) => a.y - b.y || (a.kind === 'answer' ? -1 : b.kind === 'answer' ? 1 : 0));

		// Rótulos: cada um pelo menos GAP abaixo do anterior; se passar do fim, sobe o bloco de baixo.
		let previous = -Infinity;
		for (const mark of marks) {
			mark.labelY = Math.max(mark.y, previous + GAP);
			previous = mark.labelY;
		}
		let next = height - PAD + GAP;
		// [...].reverse() e não toReversed(): este não existe no Safari do iOS 15.
		for (const mark of [...marks].reverse()) {
			mark.labelY = Math.min(mark.labelY, next - GAP);
			next = mark.labelY;
		}
		return { height, marks };
	});
</script>

<!-- A lista da rodada logo abaixo tem a mesma informação em texto: a régua é só o desenho. -->
<div class="regua" style:height="{layout.height}px" aria-hidden="true">
	<div class="bar"></div>
	<svg class="leaders" width="40" height={layout.height}>
		{#each layout.marks as mark (mark.key)}
			<line x1="0" y1={mark.y} x2="40" y2={mark.labelY} />
		{/each}
	</svg>
	{#each layout.marks as mark (mark.key)}
		<span class={['tick', mark.kind]} style:top="{mark.y}px"></span>
		<span class={['label', mark.kind]} style:top="{mark.labelY}px">{mark.label}</span>
	{/each}
</div>

<style>
	.regua {
		--bar-x: 1.25rem;
		--bar-width: 1rem;
		--leaders-x: calc(var(--bar-x) + var(--bar-width) + 0.75rem);
		position: relative;
		width: 100%;
	}

	.bar {
		position: absolute;
		top: 0;
		bottom: 0;
		left: var(--bar-x);
		width: var(--bar-width);
		background: var(--white);
		border: var(--border);
		border-radius: var(--radius-sm);
	}

	.leaders {
		position: absolute;
		top: 0;
		left: var(--leaders-x);
		overflow: visible;
	}

	.leaders line {
		stroke: var(--ink);
		stroke-width: 2;
	}

	/* Marcador: risco preto atravessando a faixa; a resposta é um quadrado verde maior. */
	.tick {
		position: absolute;
		left: calc(var(--bar-x) - 0.5rem);
		width: calc(var(--bar-width) + 1rem + 0.75rem);
		height: 4px;
		background: var(--ink);
		transform: translateY(-50%);
	}

	.tick.answer {
		left: calc(var(--bar-x) - 0.375rem);
		width: calc(var(--bar-width) + 0.75rem);
		height: calc(var(--bar-width) + 0.75rem);
		background: var(--teal);
		border: var(--border);
		border-radius: var(--radius-sm);
	}

	.label {
		position: absolute;
		left: calc(var(--leaders-x) + 40px);
		right: 0;
		width: fit-content;
		max-width: calc(100% - var(--leaders-x) - 40px);
		overflow: hidden;
		padding: 0.125rem var(--space-2);
		background: var(--white);
		border: var(--border-thin);
		border-radius: var(--radius-sm);
		font-size: var(--text-sm);
		font-weight: 500;
		line-height: 1.4;
		text-overflow: ellipsis;
		white-space: nowrap;
		transform: translateY(-50%);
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
