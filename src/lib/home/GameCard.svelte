<script module lang="ts">
	/** Quando a prévia toca: com hover/foco · enquanto visível · aberto e visível (Sanfona). */
	export type PlayMode = 'hover' | 'visible' | 'open';
</script>

<script lang="ts">
	import type { Component } from 'svelte';
	import type { Attachment } from 'svelte/attachments';
	import { resolve } from '$app/paths';
	import Chip from '#lib/components/Chip.svelte';
	import { formatPlayerRange, type GameInfo } from '#lib/games/index.ts';
	import type { PreviewProps } from '#lib/types.ts';

	// Card de um jogo na home. A mesma marcação serve aos dois layouts, trocados por CSS:
	// Vitrine (≥ 40rem): o card inteiro é o link, a prévia roda no hover.
	// Sanfona (< 40rem): a linha do jogo é um botão que abre o painel com prévia, descrição e "Jogar".
	interface Props {
		game: GameInfo;
		/** Componente da prévia (de `games/previews.ts`). */
		preview: Component<PreviewProps>;
		/** Posição na lista: atraso da entrada em cascata. */
		index: number;
		/** Sanfona: este jogo está aberto. Na Vitrine não muda nada. */
		open: boolean;
		/** Sanfona: toque na linha do jogo. */
		ontoggle: () => void;
		playMode: PlayMode;
	}

	let { game, preview: Preview, index, open, ontoggle, playMode }: Props = $props();

	let hovered = $state(false);
	let visible = $state(false);
	const playing = $derived(
		playMode === 'hover' ? hovered : playMode === 'visible' ? visible : open && visible
	);

	const panelId = $derived(`game-${game.id}-panel`);
	const descriptionId = $derived(`game-${game.id}-description`);

	/** Acompanha se o card está na tela: fora dela a prévia não roda. */
	const watchVisibility: Attachment<HTMLElement> = (node) => {
		const observer = new IntersectionObserver(
			([entry]) => {
				visible = entry?.isIntersecting ?? false;
			},
			{ threshold: 0.25 }
		);
		observer.observe(node);
		return () => observer.disconnect();
	};
</script>

<li
	class={['game', game.color, { open }]}
	style:--i={index}
	onpointerenter={() => (hovered = true)}
	onpointerleave={() => (hovered = false)}
	onfocusin={() => (hovered = true)}
	onfocusout={() => (hovered = false)}
	{@attach watchVisibility}
>
	<!-- Sanfona: a linha do jogo abre e fecha o painel. -->
	<button type="button" class="toggle" aria-expanded={open} aria-controls={panelId} onclick={ontoggle}>
		<span class="emoji" aria-hidden="true">{game.emoji}</span>
		<span class="toggle-name">{game.name}</span>
		<Chip>{formatPlayerRange(game)}</Chip>
		<span class="chevron" aria-hidden="true"></span>
	</button>

	<!-- Vitrine: emoji e pessoas no topo do card. -->
	<div class="head">
		<span class="emoji" aria-hidden="true">{game.emoji}</span>
		<Chip>{formatPlayerRange(game)}</Chip>
	</div>

	<div class="panel" id={panelId}>
		<div class="panel-inner">
			<div class="screen">
				<Preview {playing} />
			</div>
			<h3 class="name">{game.name}</h3>
			<p class="description" id={descriptionId}>{game.description}</p>
			<a
				class="play"
				href={resolve(game.route)}
				aria-label={`Jogar ${game.name}`}
				aria-describedby={descriptionId}
			>
				Jogar <span class="arrow" aria-hidden="true">→</span>
			</a>
		</div>
	</div>
</li>

<style>
	.game {
		position: relative;
		display: flex;
		flex-direction: column;
		min-width: 0;
		background: var(--card-bg);
		border: var(--border);
		border-radius: var(--radius);
		box-shadow: var(--shadow);
		color: var(--ink);
	}

	.pink {
		--card-bg: var(--pink);
	}

	.yellow {
		--card-bg: var(--yellow);
	}

	.blue {
		--card-bg: var(--blue);
	}

	.teal {
		--card-bg: var(--teal);
	}

	.orange {
		--card-bg: var(--orange);
	}

	.emoji {
		display: grid;
		flex-shrink: 0;
		place-items: center;
		background: var(--white);
		border: var(--border);
		border-radius: var(--radius);
		line-height: 1;
		transition: transform 320ms var(--ease-spring);
	}

	/* Telinha da prévia; a cena usa em e acompanha o font-size daqui. */
	.screen {
		display: flex;
		align-items: center;
		padding: 0.7rem;
		background: var(--white);
		border: var(--border-thin);
		border-radius: var(--radius-sm);
		font-size: 0.875rem;
		overflow: hidden;
	}

	.name {
		font-size: var(--text-xl);
	}

	.description {
		font-size: var(--text-sm);
		font-weight: 500;
	}

	/* Cara do Button branco (mesmo padrão), mas é um link próprio: na Vitrine ele cobre o card todo. */
	.play {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: var(--space-2);
		min-height: var(--tap-size);
		padding: var(--space-3) var(--space-5);
		background: var(--white);
		border: var(--border);
		border-radius: var(--radius);
		box-shadow: var(--shadow-sm);
		color: var(--ink);
		font-weight: 700;
		text-decoration: none;
		touch-action: manipulation;
	}

	.arrow {
		display: inline-block;
		transition: transform 260ms var(--ease-spring);
	}

	.toggle {
		display: none;
	}

	/* Entrada em cascata ao montar a home. */
	@media (prefers-reduced-motion: no-preference) {
		.game {
			animation: rise 650ms var(--ease-spring) both;
			animation-delay: calc(var(--i) * 70ms);
		}
	}

	@keyframes rise {
		from {
			opacity: 0;
			translate: 0 32px;
		}
	}

	/* ---------- Vitrine ---------- */
	@media (min-width: 40rem) {
		.game {
			gap: var(--space-3);
			padding: var(--space-5);
			transition:
				transform 240ms var(--ease-spring),
				box-shadow 240ms var(--ease-spring);
		}

		.head {
			display: flex;
			align-items: center;
			justify-content: space-between;
			gap: var(--space-3);
		}

		.emoji {
			width: 3rem;
			height: 3rem;
			font-size: 1.5rem;
		}

		/* Mesmo com o jogo "fechado" da sanfona, na Vitrine tudo aparece. */
		.panel {
			display: flex;
			flex: 1;
		}

		.panel-inner {
			display: flex;
			flex: 1;
			flex-direction: column;
			gap: var(--space-3);
		}

		.screen {
			height: 9rem;
		}

		.name {
			margin-top: var(--space-1);
		}

		.description {
			flex: 1;
		}

		/* O link cobre o card: o card inteiro é o alvo, sem interativo dentro de interativo. */
		.play::after {
			content: '';
			position: absolute;
			inset: 0;
			border-radius: var(--radius);
		}

		.play:focus-visible {
			outline: none;
		}

		.game:has(.play:focus-visible) {
			outline: 3px solid var(--ink);
			outline-offset: 3px;
		}

		.game:active {
			box-shadow: none;
		}
	}

	@media (min-width: 40rem) and (hover: hover) {
		.game:hover {
			box-shadow: var(--shadow-lg);
		}
	}

	@media (min-width: 40rem) and (hover: hover) and (prefers-reduced-motion: no-preference) {
		.game:hover {
			transform: translate(-2px, -2px);
		}

		.game:hover .emoji {
			transform: rotate(-12deg) scale(1.12);
		}

		.game:hover .arrow {
			transform: translateX(6px);
		}
	}

	@media (min-width: 40rem) and (prefers-reduced-motion: no-preference) {
		.game:active {
			transform: translate(4px, 4px);
		}
	}
</style>
