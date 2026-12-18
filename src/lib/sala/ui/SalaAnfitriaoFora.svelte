<script lang="ts">
	import Card from '#lib/components/Card.svelte';
	import type { SalaSession } from '../session.svelte.ts';

	interface Props {
		session: SalaSession<unknown>;
	}

	let { session }: Props = $props();
</script>

{#if session.host && !session.host.connected && !session.isHost}
	<Card color="yellow" padding="md" role="status">
		<p class="strong">Esperando {session.host.name} voltar.</p>
	</Card>
{/if}

<style>
	.strong {
		font-weight: 700;
	}
</style>
