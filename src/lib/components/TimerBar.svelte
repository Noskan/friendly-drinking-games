<script lang="ts">
	import { formatSeconds } from '#lib/utils/format.ts';

	// Barra de tempo: o número desce junto com o preenchimento.
	interface Props {
		remainingMs: number;
		totalMs: number;
		/** Texto antes dos segundos (ex.: "Próxima em "). */
		prefix?: string;
	}

	let { remainingMs, totalMs, prefix = '' }: Props = $props();

	const fill = $derived(totalMs > 0 ? Math.min(1, Math.max(0, remainingMs / totalMs)) : 0);
</script>

<div class="timer" role="timer">
	<span class="timer-fill" style:width={`${fill * 100}%`}></span>
	<span class="timer-text">{prefix}{formatSeconds(remainingMs)}s</span>
</div>

<style>
	.timer {
		position: relative;
		flex-shrink: 0;
		height: 1.75rem;
		overflow: hidden;
		background: var(--white);
		border: var(--border-thin);
		border-radius: var(--radius-pill);
	}

	.timer-fill {
		position: absolute;
		inset: 0 auto 0 0;
		background: var(--yellow);
		border-right: var(--border-thin);
	}

	.timer-text {
		position: relative;
		display: block;
		font-size: var(--text-sm);
		font-variant-numeric: tabular-nums;
		font-weight: 700;
		line-height: calc(1.75rem - 4px);
		text-align: center;
	}
</style>
