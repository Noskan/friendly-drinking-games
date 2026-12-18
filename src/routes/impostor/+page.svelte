<script lang="ts">
	import ImpostorLocal from '#lib/games/impostor/ImpostorLocal.svelte';
	import ImpostorSala from '#lib/games/impostor/ImpostorSala.svelte';
	import { getGame } from '#lib/games/index.ts';
	import { pageTitle } from '#lib/site.ts';

	const info = getGame('impostor');

	/** Sala (cada um no seu celular) ou um celular só passando de mão em mão. */
	let mode = $state<'sala' | 'local'>('sala');
</script>

<svelte:head>
	<title>{pageTitle(info.name)}</title>
</svelte:head>

{#if mode === 'local'}
	<ImpostorLocal />
{:else}
	<ImpostorSala onlocal={() => (mode = 'local')} />
{/if}
