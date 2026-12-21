<script lang="ts">
	import Card from '#lib/components/Card.svelte';
	import Chip from '#lib/components/Chip.svelte';
	import Lives from '#lib/components/Lives.svelte';
	import { joinNames } from '#lib/utils/format.ts';
	import { formatResult, PROVAS, STARTING_LIVES } from './rules.ts';
	import type { RelampagoEntry, RelampagoPlayer, RelampagoResult } from './types.ts';

	// Resultado de uma prova: quem perdeu copinho (e por quê) e a lista do melhor para o pior.
	interface Props {
		result: RelampagoResult;
		players: readonly RelampagoPlayer[];
		me: string | null;
	}

	let { result, players, me }: Props = $props();

	const livesOf = (id: string) => players.find((p) => p.id === id)?.lives ?? 0;
	const losers = $derived(result.entries.filter((e) => e.lost));
	const gone = $derived(losers.filter((e) => livesOf(e.id) === 0).map((e) => e.name));

	/** Por que perdeu, no singular e no plural: "Rui queimou", "Bia e Rui queimaram". */
	function reason(entry: RelampagoEntry): readonly [string, string] {
		if (!entry.sent) return result.kind === 'cego' ? ['não parou', 'não pararam'] : ['não clicou', 'não clicaram'];
		if (entry.value === null) return ['queimou', 'queimaram'];
		const worst = { sinal: 'foi o mais lento', cego: 'ficou mais longe dos 10s', metralhadora: 'clicou menos' };
		return [worst[result.kind], 'empataram no pior'];
	}

	const summary = $derived.by(() => {
		const names = joinNames(losers.map((e) => e.name));
		const plural = losers.length > 1;
		const reasons = new Set(losers.map((e) => reason(e)[0]));
		const lose = plural ? 'perdem um copinho' : 'perde um copinho';
		// Motivos diferentes (um queimou, outro não clicou): só os nomes.
		if (reasons.size > 1) return `${names} ${lose}.`;
		return `${names} ${reason(losers[0]!)[plural ? 1 : 0]} e ${lose}.`;
	});
</script>

<div class="result">
	<p class="title">{PROVAS[result.kind].emoji} {PROVAS[result.kind].name}</p>
	{#if losers.length === 0}
		<Card color="yellow" padding="md">
			<p class="strong">Empatou todo mundo no pior. Ninguém perde copinho.</p>
		</Card>
	{:else}
		<Card color="orange" padding="md">
			<p class="strong">{summary}</p>
			{#if gone.length > 0}
				<p class="strong">{joinNames(gone)} {gone.length === 1 ? 'tá' : 'tão'} fora!</p>
			{/if}
		</Card>
	{/if}
	<ol class="rows">
		{#each result.entries as entry, i (entry.id)}
			<li class={['row', { lost: entry.lost, first: i === 0 && !entry.lost }]}>
				<span class="pos" aria-hidden="true">{entry.lost ? '✗' : i + 1}</span>
				<span class="who">
					<span class="name-line">
						<span class="name">{entry.name}</span>
						{#if entry.id === me}<Chip color="blue">você</Chip>{/if}
					</span>
					<Lives lives={livesOf(entry.id)} max={STARTING_LIVES} />
				</span>
				<span class="value">{formatResult(result.kind, entry)}</span>
				{#if entry.lost}<span class="visually-hidden">, perdeu um copinho</span>{/if}
			</li>
		{/each}
	</ol>
</div>

<style>
	.result {
		display: flex;
		flex-direction: column;
		gap: var(--space-4);
	}

	.title {
		font-size: var(--text-lg);
		font-weight: 700;
	}

	.strong {
		font-weight: 700;
		overflow-wrap: anywhere;
	}

	.rows {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--space-2);
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.row {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		min-height: var(--tap-size);
		padding: var(--space-2) var(--space-4);
		background: var(--white);
		border: var(--border);
		border-radius: var(--radius);
	}

	.row.first {
		background: var(--yellow);
	}

	.row.lost {
		background: var(--orange);
	}

	.pos {
		width: 1.25rem;
		font-weight: 700;
		text-align: center;
	}

	/* Nome e chip em cima, copinhos embaixo: o nome não briga com o valor por espaço. */
	.who {
		display: flex;
		flex: 1;
		flex-direction: column;
		align-items: flex-start;
		gap: var(--space-1);
		min-width: 0;
	}

	.name-line {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		max-width: 100%;
	}

	.name {
		min-width: 0;
		overflow: hidden;
		font-weight: 500;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.value {
		font-weight: 700;
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}
</style>
