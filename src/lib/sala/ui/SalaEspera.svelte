<script lang="ts">
	import type { Snippet } from 'svelte';
	import Button from '#lib/components/Button.svelte';
	import Card from '#lib/components/Card.svelte';
	import type { SalaSession } from '../session.svelte.ts';
	import SalaAnfitriaoFora from './SalaAnfitriaoFora.svelte';
	import SalaAviso from './SalaAviso.svelte';
	import SalaMembros from './SalaMembros.svelte';
	import SalaTrocarJogo from './SalaTrocarJogo.svelte';

	interface Props {
		session: SalaSession<unknown>;
		/** Ações no lugar do "Começar" padrão (o jogo decide o que o anfitrião e os outros veem). */
		actions?: Snippet;
	}

	let { session, actions }: Props = $props();

	const count = $derived(session.snapshot?.members.length ?? 0);
</script>

{#if session.snapshot}
	<section class="flow">
		<SalaAnfitriaoFora {session} />
		<Card>
			<div class="code-card">
				<p class="label">Sala</p>
				<p class="code">{session.snapshot.code}</p>
			</div>
		</Card>
		{#if session.canShare}
			<Button block variant="white" onclick={() => session.shareLink()}>
				{session.copied ? 'Link copiado' : 'Compartilhar link'}
			</Button>
		{/if}
		<SalaMembros {session} />
		<SalaAviso {session} />
		{#if actions}
			{@render actions()}
		{:else if session.isHost}
			<Button block disabled={count < session.minPlayers} onclick={() => session.start()}>Começar</Button>
			{#if count < session.minPlayers}
				<p class="hint">Precisa de pelo menos {session.minPlayers} pessoas. Mande o link pra galera.</p>
			{/if}
		{:else}
			<p class="lead">Esperando {session.hostName} começar.</p>
		{/if}
		<SalaTrocarJogo {session} />
	</section>
{/if}

<style>
	.flow {
		display: flex;
		flex-direction: column;
		gap: var(--space-5);
	}

	.label {
		font-size: var(--text-sm);
		font-weight: 700;
		text-transform: uppercase;
		letter-spacing: 0.06em;
	}

	.lead {
		font-size: var(--text-lg);
		font-weight: 500;
	}

	.hint {
		color: var(--ink-soft);
		font-size: var(--text-sm);
	}

	.code-card {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: var(--space-2);
		text-align: center;
	}

	.code {
		font-size: var(--text-display);
		font-weight: 700;
		line-height: 1;
		letter-spacing: 0.08em;
	}
</style>
