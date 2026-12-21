<script lang="ts">
	import Card from '#lib/components/Card.svelte';
	import TimerBar from '#lib/components/TimerBar.svelte';
	import { MASH_MS, MAX_TAPS } from './rules.ts';
	import { isTapKey, isTapPointer, localAt } from './taps.ts';
	import type { ProvaEdges } from './timeline.ts';

	// Metralhadora: conta os cliques por 5 segundos, medidos aqui, e manda a contagem sozinha no fim.
	interface Props {
		edges: ProvaEdges;
		serverNow: () => number;
		onresult: (value: number | null) => void;
	}

	let { edges, serverNow, onresult }: Props = $props();

	let count = $state(0);
	let elapsed = $state(0);
	let done = $state(false);
	/** performance.now() do começo da prova (se a tela abriu atrasada, conta o atraso). */
	let startAt: number | null = null;
	let area = $state<HTMLElement>();

	$effect(() => {
		area?.focus({ preventScroll: true });
	});

	$effect(() => {
		let frame = requestAnimationFrame(function loop() {
			startAt ??= localAt(edges.goAt, serverNow());
			if (!done) {
				elapsed = performance.now() - startAt;
				if (elapsed >= MASH_MS) {
					done = true;
					onresult(Math.min(MAX_TAPS, count));
				}
			}
			frame = requestAnimationFrame(loop);
		});
		return () => cancelAnimationFrame(frame);
	});

	function tap() {
		if (!done && startAt !== null) count += 1;
	}

	function onkeydown(event: KeyboardEvent) {
		if (!isTapKey(event)) return;
		event.preventDefault();
		tap();
	}
</script>

<svelte:window {onkeydown} />

<div class="prova">
	<TimerBar remainingMs={Math.max(0, MASH_MS - elapsed)} totalMs={MASH_MS} />
	<Card>
		<div class="center">
			<p class="label">Cliques</p>
			<p class="count">{count}</p>
		</div>
	</Card>
	<div
		bind:this={area}
		class={['area', { off: done }]}
		role="button"
		tabindex="0"
		aria-disabled={done}
		onpointerdown={(event) => isTapPointer(event) && tap()}
	>
		{done ? 'Acabou!' : 'Clique! Clique!'}
	</div>
	<p class="hint">Vale espaço também.</p>
</div>

<style>
	.prova {
		display: flex;
		flex-direction: column;
		gap: var(--space-4);
	}

	.center {
		display: grid;
		justify-items: center;
		gap: var(--space-2);
		text-align: center;
	}

	.label {
		font-size: var(--text-sm);
		font-weight: 700;
		text-transform: uppercase;
		letter-spacing: 0.06em;
	}

	.count {
		font-size: var(--text-display);
		font-weight: 700;
		line-height: 1;
		font-variant-numeric: tabular-nums;
	}

	.hint {
		color: var(--ink-soft);
		font-size: var(--text-sm);
		text-align: center;
	}

	.area {
		display: grid;
		place-items: center;
		min-height: min(16rem, 35vh);
		background: var(--pink);
		border: var(--border);
		border-radius: var(--radius);
		box-shadow: var(--shadow);
		font-size: var(--text-xl);
		font-weight: 700;
		cursor: pointer;
		user-select: none;
		-webkit-user-select: none;
		touch-action: manipulation;
	}

	.area.off {
		background: var(--bg);
		box-shadow: none;
		color: var(--ink-soft);
		cursor: default;
	}

	@media (prefers-reduced-motion: no-preference) {
		.area:active:not(.off) {
			translate: 2px 2px;
			box-shadow: none;
		}
	}
</style>
