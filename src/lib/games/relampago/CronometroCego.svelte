<script lang="ts">
	import Card from '#lib/components/Card.svelte';
	import { BLIND_MAX_MS, BLIND_TARGET_MS, BLIND_VISIBLE_MS } from './rules.ts';
	import { clockText, isTapKey, isTapPointer, localAt } from './taps.ts';
	import type { ProvaEdges } from './timeline.ts';

	// Cronômetro cego: o relógio anda desde o começo da prova e some depois de 3 segundos. Quem para manda o
	// tempo medido aqui. Manda uma vez só.
	interface Props {
		edges: ProvaEdges;
		serverNow: () => number;
		onresult: (value: number | null) => void;
	}

	let { edges, serverNow, onresult }: Props = $props();

	let step = $state<'running' | 'done' | 'over'>('running');
	let elapsed = $state(0);
	/** performance.now() do começo da prova (se a tela abriu atrasada, conta o atraso). */
	let startAt: number | null = null;
	let area = $state<HTMLElement>();

	$effect(() => {
		area?.focus({ preventScroll: true });
	});

	$effect(() => {
		let frame = requestAnimationFrame(function loop() {
			startAt ??= localAt(edges.goAt, serverNow());
			if (step === 'running') {
				elapsed = performance.now() - startAt;
				if (elapsed >= BLIND_MAX_MS) step = 'over';
			}
			frame = requestAnimationFrame(loop);
		});
		return () => cancelAnimationFrame(frame);
	});

	function stop() {
		if (step !== 'running' || startAt === null) return;
		step = 'done';
		elapsed = performance.now() - startAt;
		onresult(Math.min(BLIND_MAX_MS, Math.round(elapsed)));
	}

	function onkeydown(event: KeyboardEvent) {
		if (!isTapKey(event)) return;
		event.preventDefault();
		stop();
	}

	const visible = $derived(step !== 'running' || elapsed < BLIND_VISIBLE_MS);
</script>

<svelte:window {onkeydown} />

<div class="prova">
	<Card padding="md">
		<div class="center">
			<p class="label">Pare em</p>
			<p class="target">{clockText(BLIND_TARGET_MS)}s</p>
		</div>
	</Card>
	<Card>
		<div class="center">
			<p class="clock" aria-hidden={step === 'running'}>{visible ? clockText(elapsed) : '?,??'}</p>
			<p class="hint">
				{#if step === 'over'}
					Não parou a tempo.
				{:else if step === 'done'}
					Parou!
				{:else}
					O relógio some depois de 3s. Conte de cabeça.
				{/if}
			</p>
		</div>
	</Card>
	<div
		bind:this={area}
		class={['area', { off: step !== 'running' }]}
		role="button"
		tabindex="0"
		aria-disabled={step !== 'running'}
		onpointerdown={(event) => isTapPointer(event) && stop()}
	>
		Parar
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

	.target {
		font-size: var(--text-2xl);
		font-weight: 700;
		font-variant-numeric: tabular-nums;
	}

	.clock {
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
		min-height: 8rem;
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
