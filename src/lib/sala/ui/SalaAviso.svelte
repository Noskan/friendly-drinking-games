<script lang="ts">
	import Card from '#lib/components/Card.svelte';
	import type { SalaSession } from '../session.svelte.ts';

	interface Props {
		session: SalaSession<unknown>;
	}

	let { session }: Props = $props();
</script>

{#if session.notice}
	<Card color="orange" padding="md" role="alert">
		<p class="strong">{session.notice}</p>
	</Card>
{/if}

<style>
	.strong {
		font-weight: 700;
	}
</style>
