<script lang="ts">
	import Button from '#lib/components/Button.svelte';
	import Chip from '#lib/components/Chip.svelte';
	import type { SalaSession } from '../session.svelte.ts';

	interface Props {
		session: SalaSession<unknown>;
	}

	let { session }: Props = $props();
</script>

{#if session.snapshot}
	{@const snapshot = session.snapshot}
	<section class="block" aria-labelledby="members-title">
		<h3 id="members-title">Quem tá na sala ({snapshot.members.length})</h3>
		<ul class="rows">
			{#each snapshot.members as member (member.id)}
				<li class={['row', { dim: !member.connected }]}>
					<span class="name">{member.name}</span>
					<span class="tags">
						{#if member.id === snapshot.hostId}<Chip color="yellow">anfitrião(ã)</Chip>{/if}
						{#if member.id === snapshot.me}<Chip color="blue">você</Chip>{/if}
						{#if !member.connected}<Chip color="orange">offline</Chip>{/if}
					</span>
					{#if session.isHost && member.id !== snapshot.me}
						<Button variant="white" onclick={() => session.removeMember(member)}>Tirar</Button>
					{/if}
				</li>
			{/each}
		</ul>
	</section>
{/if}

<style>
	h3 {
		font-size: var(--text-lg);
	}

	/* minmax(0, 1fr): sem isso a trilha cresce até o nome inteiro (nowrap) e a linha passa da tela. */
	.block {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--space-3);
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

	.row.dim {
		background: var(--bg);
	}

	.name {
		flex: 1;
		min-width: 0;
		overflow: hidden;
		font-weight: 500;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.tags {
		display: flex;
		flex-wrap: wrap;
		justify-content: flex-end;
		gap: var(--space-1);
	}
</style>
