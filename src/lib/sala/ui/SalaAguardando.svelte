<script lang="ts">
	import Card from '#lib/components/Card.svelte';
	import type { SalaSession } from '../session.svelte.ts';
	import SalaAnfitriaoFora from './SalaAnfitriaoFora.svelte';
	import SalaMembros from './SalaMembros.svelte';

	interface Props {
		session: SalaSession<unknown>;
		/** Ex.: "Partida em andamento. Você entra na próxima." */
		text: string;
	}

	let { session, text }: Props = $props();
</script>

<section class="flow">
	<SalaAnfitriaoFora {session} />
	<Card color="blue" padding="xl">
		<p class="big">{text}</p>
	</Card>
	<SalaMembros {session} />
</section>

<style>
	.flow {
		display: flex;
		flex-direction: column;
		gap: var(--space-5);
	}

	.big {
		font-size: var(--text-2xl);
		font-weight: 700;
		line-height: 1.1;
		overflow-wrap: anywhere;
	}
</style>
