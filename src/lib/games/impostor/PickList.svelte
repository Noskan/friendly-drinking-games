<script lang="ts">
	interface Props {
		items: { id: string; label: string }[];
		/** Com seleção (`string | null`), os botões viram alternáveis (`aria-pressed`). Sem, tocar já escolhe. */
		selected?: string | null;
		onpick: (id: string) => void;
	}

	let { items, selected, onpick }: Props = $props();
</script>

<ul class="pick-list">
	{#each items as item (item.id)}
		{@const isSelected = selected === item.id}
		<li>
			<button
				type="button"
				class="pick"
				class:selected={isSelected}
				aria-pressed={selected === undefined ? undefined : isSelected}
				onclick={() => onpick(item.id)}
			>
				{item.label}
			</button>
		</li>
	{/each}
</ul>

<style>
	.pick-list {
		display: grid;
		gap: var(--space-2);
		margin: 0;
		padding: 0;
		list-style: none;
	}

	/* Mesmo padrão do Button / jogadores selecionáveis do Se passou. */
	.pick {
		width: 100%;
		min-height: var(--tap-size);
		padding: var(--space-2) var(--space-4);
		overflow: hidden;
		background: var(--white);
		border: var(--border);
		border-radius: var(--radius);
		box-shadow: var(--shadow-sm);
		color: var(--ink);
		font-size: var(--text-base);
		font-weight: 500;
		text-align: left;
		text-overflow: ellipsis;
		white-space: nowrap;
		cursor: pointer;
		touch-action: manipulation;
		transition:
			transform 120ms ease-out,
			box-shadow 120ms ease-out,
			background-color 150ms ease-out;
	}

	.pick.selected {
		background: var(--yellow);
		font-weight: 700;
	}

	@media (hover: hover) {
		.pick:hover {
			box-shadow: var(--shadow-md);
		}
	}

	.pick:active {
		box-shadow: none;
	}

	@media (prefers-reduced-motion: no-preference) and (hover: hover) {
		.pick:hover {
			transform: translate(-1px, -1px);
		}
	}

	@media (prefers-reduced-motion: no-preference) {
		.pick:active {
			transform: translate(2px, 2px);
		}
	}
</style>
