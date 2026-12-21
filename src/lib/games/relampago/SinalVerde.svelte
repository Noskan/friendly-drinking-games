<script lang="ts">
	import { REACT_WINDOW_MS } from './rules.ts';
	import { isTapKey, isTapPointer } from './taps.ts';
	import type { ProvaEdges } from './timeline.ts';

	// Sinal verde: laranja até a hora sorteada, verde depois. O reflexo é medido aqui, do quadro em que a tela
	// ficou verde até o toque. Tocar antes é queimar (null). Manda uma vez só.
	interface Props {
		edges: ProvaEdges;
		serverNow: () => number;
		onresult: (value: number | null) => void;
	}

	let { edges, serverNow, onresult }: Props = $props();

	let step = $state<'wait' | 'go' | 'done' | 'over'>('wait');
	let burned = $state(false);
	/** performance.now() do quadro verde. */
	let greenAt = 0;
	let area = $state<HTMLElement>();

	$effect(() => {
		area?.focus({ preventScroll: true });
	});

	$effect(() => {
		let frame = requestAnimationFrame(function loop() {
			const now = serverNow();
			if (step === 'wait' && edges.signalAt !== null && now >= edges.signalAt) {
				step = 'go';
				greenAt = performance.now();
			}
			if (step === 'go' && now >= edges.deadline) step = 'over';
			frame = requestAnimationFrame(loop);
		});
		return () => cancelAnimationFrame(frame);
	});

	function tap() {
		if (step === 'wait') {
			step = 'done';
			burned = true;
			onresult(null);
		} else if (step === 'go') {
			step = 'done';
			onresult(Math.min(REACT_WINDOW_MS, Math.round(performance.now() - greenAt)));
		}
	}

	function onkeydown(event: KeyboardEvent) {
		if (!isTapKey(event)) return;
		event.preventDefault();
		tap();
	}

	const color = $derived(step === 'wait' || burned ? 'orange' : step === 'go' ? 'teal' : 'white');
</script>

<svelte:window {onkeydown} />

<div
	bind:this={area}
	class={['area', color]}
	role="button"
	tabindex="0"
	aria-label="Clique quando ficar verde"
	onpointerdown={(event) => isTapPointer(event) && tap()}
>
	<p class="big" aria-live="assertive">
		{#if step === 'wait'}
			Espere…
		{:else if step === 'go'}
			AGORA!
		{:else if burned}
			Queimou!
		{:else if step === 'over'}
			Não deu tempo
		{:else}
			Foi!
		{/if}
	</p>
	{#if step === 'wait'}
		<p class="small">Clique ou aperte espaço quando ficar verde</p>
	{/if}
</div>

<style>
	.area {
		display: grid;
		place-content: center;
		gap: var(--space-3);
		min-height: min(28rem, 60vh);
		padding: var(--space-4);
		border: var(--border);
		border-radius: var(--radius);
		box-shadow: var(--shadow);
		text-align: center;
		cursor: pointer;
		user-select: none;
		-webkit-user-select: none;
		touch-action: manipulation;
	}

	.orange {
		background: var(--orange);
	}

	.teal {
		background: var(--teal);
	}

	.white {
		background: var(--white);
	}

	.big {
		font-size: var(--text-display);
		font-weight: 700;
		line-height: 1;
	}

	.small {
		font-size: var(--text-sm);
		font-weight: 500;
	}
</style>
