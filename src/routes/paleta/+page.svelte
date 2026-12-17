<script lang="ts">
	import type { Component } from 'svelte';
	import Button from '#lib/components/Button.svelte';
	import ColorSlider from '#lib/components/ColorSlider.svelte';
	import GameHeader from '#lib/components/GameHeader.svelte';
	import { getGame } from '#lib/games/index.ts';
	import ClassicSwatch from '#lib/games/paleta/ClassicSwatch.svelte';
	import { PaletaGame } from '#lib/games/paleta/game.svelte.ts';
	import { MIN_ROUNDS } from '#lib/games/paleta/modes.ts';
	import type { PaletaModeId, SwatchProps } from '#lib/games/paleta/types.ts';
	import { pageTitle } from '#lib/site.ts';
	import { screenIn, screenOut } from '#lib/utils/motion.ts';

	const info = getGame('paleta');
	const game = new PaletaGame();

	/** Cada modo desenha a cor do seu jeito; o resto da tela é comum. */
	const swatches = { classico: ClassicSwatch } satisfies Record<PaletaModeId, Component<SwatchProps>>;

	/** Dentro da partida a tela muda a cada fase e a cada rodada. */
	const screenKey = $derived(game.stage === 'playing' ? `${game.screen}-${game.round}` : game.screen);

	const roundsText = (n: number) => `${n} rodadas`;
</script>

<svelte:head>
	<title>{pageTitle(info.name)}</title>
</svelte:head>

<GameHeader
	title={info.name}
	color={info.color}
	confirmLeave={game.inMatch}
	leaveMessage="Vai sair mesmo? Essa partida se perde."
/>

<div class="stage">
	{#key screenKey}
		<div class="screen" in:screenIn out:screenOut>
			{#if game.screen === 'home'}
				<section class="flow">
					<p class="lead">{info.description}</p>
					<div class="actions">
						<Button block onclick={() => game.openCreate()}>Criar partida</Button>
						<Button block variant="white" onclick={() => game.openSolo()}>Jogar sozinho</Button>
						<Button block variant="white" onclick={() => game.openJoin()}>Entrar com código</Button>
					</div>
				</section>
			{:else if game.screen === 'setup-solo' || game.screen === 'setup-code'}
				<section class="flow">
					<div class="field">
						<p class="label" aria-hidden="true">Rodadas</p>
						<p class="big">{roundsText(game.rounds)}</p>
						<ColorSlider
							value={game.rounds}
							min={MIN_ROUNDS}
							max={game.mode.maxRounds}
							step={1}
							label="Rodadas"
							valueText={roundsText(game.rounds)}
							track="var(--white)"
							onchange={(n) => game.setRounds(n)}
						/>
					</div>
					<div class="actions">
						{#if game.screen === 'setup-solo'}
							<Button block onclick={() => game.startSolo()}>Começar</Button>
						{:else}
							<Button block onclick={() => game.createMatch()}>Criar código</Button>
						{/if}
						<Button block variant="white" onclick={() => game.back()}>Voltar</Button>
					</div>
				</section>
			{/if}
		</div>
	{/key}
</div>

<style>
	.screen {
		display: flex;
		flex-direction: column;
	}

	.flow {
		display: flex;
		flex-direction: column;
		gap: var(--space-5);
	}

	.actions {
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
	}

	.field {
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
	}

	.lead {
		font-size: var(--text-lg);
		font-weight: 500;
	}

	.label {
		font-size: var(--text-sm);
		font-weight: 700;
		text-transform: uppercase;
		letter-spacing: 0.06em;
	}

	.big {
		font-size: var(--text-2xl);
		font-weight: 700;
		line-height: 1.1;
	}
</style>
