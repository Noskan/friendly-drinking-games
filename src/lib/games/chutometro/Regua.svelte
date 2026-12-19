<script lang="ts">
	import { reguaLayout } from './regua.ts';
	import type { RoundResult } from './types.ts';

	interface Props {
		result: RoundResult;
	}

	let { result }: Props = $props();

	/** Do centro da faixa até o começo e o fim do risco que leva ao rótulo (px). */
	const LEADER_START = 14;
	const LEADER_END = 32;

	/** Altura de cada rótulo na tela: com nomes compridos ele quebra linha e a régua abre espaço. */
	const labelHeights = $state<Record<string, number>>({});
	const layout = $derived(reguaLayout(result, labelHeights));
</script>

<!-- Só o desenho: quem usa a régua põe a mesma informação em texto para leitor de tela. -->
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
		<span
			class={['label', mark.kind, mark.side]}
			style:top="{mark.labelY}px"
			bind:offsetHeight={labelHeights[mark.key]}
		>
			<b>{mark.value}</b>
			<span>{mark.names}</span>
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
		overflow-wrap: anywhere;
		transform: translateY(-50%);
	}

	.label.right {
		left: calc(50% + var(--leader-end));
	}

	.label.left {
		right: calc(50% + var(--leader-end));
		text-align: right;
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
