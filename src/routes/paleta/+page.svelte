<script lang="ts">
	import { getGame } from '#lib/games/index.ts';
	import PaletaSala from '#lib/games/paleta/PaletaSala.svelte';
	import PaletaSolo from '#lib/games/paleta/PaletaSolo.svelte';
	import { pageTitle } from '#lib/site.ts';

	const info = getGame('paleta');

	/** Sala (cada um no seu celular) ou sozinho, no próprio ritmo. */
	let mode = $state<'sala' | 'solo'>('sala');
</script>

<svelte:head>
	<title>{pageTitle(info.name)}</title>
</svelte:head>

{#if mode === 'solo'}
	<PaletaSolo onexit={() => (mode = 'sala')} />
{:else}
	<PaletaSala onsolo={() => (mode = 'solo')} />
{/if}
