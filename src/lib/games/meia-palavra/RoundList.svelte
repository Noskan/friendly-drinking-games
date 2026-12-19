<script lang="ts">
	import Button from '#lib/components/Button.svelte';
	import Chip from '#lib/components/Chip.svelte';
	import type { MeiaPalavraEntryView } from './types.ts';

	// Revelação: o que cada um escreveu, os pontos da rodada e o placar. O anfitrião aceita ou recusa respostas.
	interface Props {
		entries: readonly MeiaPalavraEntryView[];
		/** Id de quem vê. */
		me: string | null;
		/** Só para o anfitrião: muda a decisão sobre a resposta de alguém. */
		onjudge?: (id: string, correct: boolean) => void;
	}

	let { entries, me, onjudge }: Props = $props();

	const pointsText = (points: number) => (points > 0 ? `+${points}` : '0');
	const totalText = (total: number) => `${total} ${total === 1 ? 'ponto' : 'pontos'}`;
</script>

<ol class="list">
	{#each entries as entry (entry.id)}
		<li class={['entry', { correct: entry.correct, silent: entry.text === null }]}>
			<div class="top">
				<div class="who">
					<span class="name">{entry.name}</span>
					{#if entry.id === me}<Chip color="blue">você</Chip>{/if}
					{#if entry.first}<Chip color="yellow">1º a acertar</Chip>{/if}
					{#if entry.byTable}<Chip>{entry.correct ? 'aceita' : 'recusada'} pela mesa</Chip>{/if}
				</div>
				<span class="points">{pointsText(entry.points)}<span class="visually-hidden"> na rodada</span></span>
			</div>
			{#if entry.text === null}
				<p class="text soft">não respondeu</p>
			{:else}
				<p class="text">
					“{entry.text}”<span class="visually-hidden">{entry.correct ? ', certa' : ', errada'}</span>
				</p>
			{/if}
			<div class="bottom">
				<span class="total">{totalText(entry.total)}</span>
				{#if onjudge && entry.text !== null}
					<Button
						variant={entry.correct ? 'white' : 'yellow'}
						aria-label={`${entry.correct ? 'Recusar' : 'Aceitar'} a resposta de ${entry.name}`}
						onclick={() => onjudge(entry.id, !entry.correct)}
					>
						{entry.correct ? 'Recusar' : 'Aceitar'}
					</Button>
				{/if}
			</div>
		</li>
	{/each}
</ol>

<style>
	.list {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--space-3);
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.entry {
		display: flex;
		flex-direction: column;
		gap: var(--space-1);
		padding: var(--space-3) var(--space-4);
		background: var(--white);
		border: var(--border);
		border-radius: var(--radius);
		box-shadow: var(--shadow);
	}

	.correct {
		background: var(--teal);
	}

	.silent {
		background: var(--bg);
		box-shadow: none;
	}

	.top,
	.bottom {
		display: flex;
		justify-content: space-between;
		gap: var(--space-3);
	}

	.top {
		align-items: flex-start;
	}

	.bottom {
		align-items: center;
	}

	.who {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--space-1) var(--space-2);
		min-width: 0;
	}

	.name,
	.points {
		font-size: var(--text-lg);
		font-weight: 700;
		line-height: 1.25;
	}

	.name {
		min-width: 0;
		overflow-wrap: anywhere;
	}

	.points,
	.total {
		font-variant-numeric: tabular-nums;
	}

	.text {
		font-weight: 500;
		overflow-wrap: anywhere;
	}

	.soft {
		color: var(--ink-soft);
	}

	.total {
		font-size: var(--text-sm);
	}
</style>
