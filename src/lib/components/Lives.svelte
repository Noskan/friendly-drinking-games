<script lang="ts">
	import shot from '#lib/assets/shot.webp';

	interface Props {
		lives: number;
		/** Total de vidas: um copinho por vida, apagado quando perdida. Sem ele, um copinho e o número (placar). */
		max?: number;
	}

	let { lives, max }: Props = $props();

	const label = $derived(lives === 1 ? '1 vida' : `${lives} vidas`);
</script>

<!-- Tamanho pela fonte do pai: o copinho tem 1.5em de altura (1.2em no placar). -->
<span class={['lives', { count: max === undefined }]} role="img" aria-label={label}>
	{#if max === undefined}
		<img class="shot" src={shot} alt="" width="77" height="96" />
		{lives}
	{:else}
		{#each { length: max }, i (i)}
			<img class={['shot', { lost: i >= lives }]} src={shot} alt="" width="77" height="96" />
		{/each}
	{/if}
</span>

<style>
	.lives {
		display: inline-flex;
		flex-shrink: 0;
		align-items: center;
		gap: 0.15em;
	}

	.shot {
		display: block;
		width: auto;
		height: 1.5em;
	}

	.count {
		gap: 0.3em;
	}

	.count .shot {
		height: 1.2em;
	}

	/* Vida perdida: copinho cinza e claro, contorno incluso. */
	.lost {
		filter: grayscale(1) contrast(0.4) brightness(1.4);
	}
</style>
