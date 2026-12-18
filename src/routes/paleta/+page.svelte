<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { getGame } from '#lib/games/index.ts';
	import PaletaSolo from '#lib/games/paleta/PaletaSolo.svelte';
	import { pageTitle } from '#lib/site.ts';

	const info = getGame('paleta');
</script>

<svelte:head>
	<title>{pageTitle(info.name)}</title>
</svelte:head>

<PaletaSolo onexit={() => goto(resolve('/'))} />
