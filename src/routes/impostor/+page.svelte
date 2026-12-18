<script lang="ts">
	import ImpostorLocal from '#lib/games/impostor/ImpostorLocal.svelte';
	import { getGame } from '#lib/games/index.ts';
	import { pageTitle } from '#lib/site.ts';

	const info = getGame('impostor');
</script>

<svelte:head>
	<title>{pageTitle(info.name)}</title>
</svelte:head>

<ImpostorLocal />
