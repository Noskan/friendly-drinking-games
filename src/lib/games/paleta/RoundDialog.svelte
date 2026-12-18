<script lang="ts">
	import type { Snippet } from 'svelte';
	import Button from '#lib/components/Button.svelte';
	import { settleTaps } from '#lib/utils/motion.ts';

	// Uma rodada maior, num <dialog> por cima do resumo. Monte só quando houver o que mostrar: abre sozinho.
	interface Props {
		/** Id do elemento (dentro de `children`) que dá nome ao dialog. */
		labelledby: string;
		onclose: () => void;
		children: Snippet;
	}

	let { labelledby, onclose, children }: Props = $props();

	/** Toque fora do dialog (no fundo escuro) fecha. Toque dentro, mesmo sem acertar um filho, não. */
	function closeOnBackdrop(event: MouseEvent & { currentTarget: HTMLDialogElement }) {
		const dialog = event.currentTarget;
		if (event.target !== dialog) return;
		const r = dialog.getBoundingClientRect();
		const inside =
			event.clientX >= r.left && event.clientX <= r.right && event.clientY >= r.top && event.clientY <= r.bottom;
		if (!inside) dialog.close();
	}
</script>

<!-- Esc e o gesto de voltar fecham pelo próprio <dialog>; o clique só cobre o fundo. -->
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<dialog
	class="detail"
	aria-labelledby={labelledby}
	{@attach (dialog) => dialog.showModal()}
	{onclose}
	onclick={closeOnBackdrop}
>
	<div class="detail-body" {@attach settleTaps}>
		{@render children()}
		<form method="dialog">
			<Button block type="submit">Fechar</Button>
		</form>
	</div>
</dialog>

<style>
	.detail {
		width: min(100% - 2 * var(--space-4), var(--content-width));
		max-width: none;
		height: min(100dvh - 2 * var(--space-4), 48rem);
		max-height: none;
		margin: auto;
		padding: 0;
		overflow: hidden;
		background: var(--white);
		border: var(--border);
		border-radius: var(--radius);
		box-shadow: var(--shadow-lg);
		color: var(--ink);
	}

	.detail::backdrop {
		background: color-mix(in srgb, var(--ink) 60%, transparent);
	}

	@media (prefers-reduced-motion: no-preference) {
		.detail {
			animation: detail-in 200ms ease-out;
		}

		@keyframes detail-in {
			from {
				opacity: 0;
				transform: translateY(16px);
			}
		}
	}

	.detail-body {
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
		height: 100%;
		padding: var(--space-4);
		overflow-y: auto;
	}
</style>
