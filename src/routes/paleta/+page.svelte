<script lang="ts">
	import { onMount, type Component } from 'svelte';
	import { replaceState } from '$app/navigation';
	import { resolve } from '$app/paths';
	import Button from '#lib/components/Button.svelte';
	import Card from '#lib/components/Card.svelte';
	import Chip from '#lib/components/Chip.svelte';
	import ColorSlider from '#lib/components/ColorSlider.svelte';
	import GameHeader from '#lib/components/GameHeader.svelte';
	import { getGame } from '#lib/games/index.ts';
	import ClassicSwatch from '#lib/games/paleta/ClassicSwatch.svelte';
	import FiguraSwatch, { preloadFiguras } from '#lib/games/paleta/FiguraSwatch.svelte';
	import ModeDemo from '#lib/games/paleta/ModeDemo.svelte';
	import { HUE_TRACK, hsvToRgb8, rgb8ToCss, scoreReaction, scoreTier } from '#lib/games/paleta/color.ts';
	import { pickDemo } from '#lib/games/paleta/demo.ts';
	import { PaletaGame } from '#lib/games/paleta/game.svelte.ts';
	import { MIN_ROUNDS, MODES } from '#lib/games/paleta/modes.ts';
	import { countdownLabel, formatSeconds } from '#lib/games/paleta/timeline.ts';
	import type { PaletaModeId, SwatchProps } from '#lib/games/paleta/types.ts';
	import { pageTitle } from '#lib/site.ts';
	import { listItem, screenIn, screenOut, settleTaps } from '#lib/utils/motion.ts';

	const info = getGame('paleta');
	const game = new PaletaGame();

	/** Cada modo desenha a cor do seu jeito; o resto da tela é comum. */
	const swatches = {
		classico: ClassicSwatch,
		brasileirao: FiguraSwatch,
		marcas: FiguraSwatch
	} satisfies Record<PaletaModeId, Component<SwatchProps>>;
	const Swatch = $derived(swatches[game.mode.id]);

	/** Modos que baixam o desenho de cada rodada: começa assim que a partida é sorteada. */
	const preloaders: Partial<Record<PaletaModeId, (items: unknown[]) => void>> = {
		brasileirao: preloadFiguras,
		marcas: preloadFiguras
	};
	$effect(() => {
		const plan = game.plan;
		if (plan) preloaders[game.mode.id]?.(plan.rounds.map((r) => r.item));
	});

	/** Prévia de cada modo na tela de escolha: um exemplo sorteado a cada carregamento da página. */
	const demos = new Map(MODES.map((mode) => [mode.id, pickDemo(mode, Math.random)]));
	$effect(() => {
		if (game.screen !== 'setup-solo' && game.screen !== 'setup-code') return;
		for (const [id, demo] of demos) preloaders[id]?.([demo.item]);
	});

	/** Dentro da partida a tela muda a cada fase e a cada rodada. */
	const screenKey = $derived(game.stage === 'playing' ? `${game.screen}-${game.round}` : game.screen);

	// Relógio: durante a partida, avança o estado a cada quadro.
	$effect(() => {
		if (game.stage !== 'playing') return;
		let frame = requestAnimationFrame(function loop() {
			game.tick();
			frame = requestAnimationFrame(loop);
		});
		return () => cancelAnimationFrame(frame);
	});

	const roundsText = (n: number) => `${n} rodadas`;

	// Partida com código: o link leva o código no hash (#KNQUSW). A página é pré-renderizada,
	// então o hash só é lido no navegador.
	let codeInput = $state('');
	let canShare = $state(false);
	let copied = $state(false);
	let copiedTimer: ReturnType<typeof setTimeout> | undefined;

	const CODE_ERRORS = {
		invalid: 'Esse código não existe. Confira com quem criou.',
		version: 'Esse código é de outra versão do Paleta. Todo mundo recarregue a página e crie um código novo.'
	} as const;

	onMount(() => {
		canShare = typeof navigator.share === 'function' || typeof navigator.clipboard?.writeText === 'function';
		const hash = decodeURIComponent(location.hash.slice(1)).trim();
		if (hash) {
			game.openJoin();
			codeInput = hash;
			game.joinMatch(hash);
		}
		return () => clearTimeout(copiedTimer);
	});

	/** Volta ao início do Paleta e tira o código da URL, para um reload não reabrir a partida velha. */
	function goHome(action: () => void) {
		action();
		codeInput = '';
		if (location.hash) replaceState(resolve('paleta/'), {});
	}

	function join(event: SubmitEvent) {
		event.preventDefault();
		game.joinMatch(codeInput);
	}

	async function shareLink() {
		if (!game.code) return;
		const url = `${new URL(resolve('paleta/'), location.origin).href}#${game.code}`;
		if (typeof navigator.share === 'function') {
			try {
				await navigator.share({ url });
			} catch {
				// Cancelado pelo usuário: nada a fazer.
			}
			return;
		}
		try {
			await navigator.clipboard.writeText(url);
			copied = true;
			clearTimeout(copiedTimer);
			copiedTimer = setTimeout(() => (copied = false), 2000);
		} catch {
			// Sem permissão: o código grande na tela basta.
		}
	}

	// Tela acesa durante a partida: entre um ajuste e o próximo passam ~14s sem toque.
	$effect(() => {
		if (game.stage !== 'playing' || !('wakeLock' in navigator)) return;
		let active = true;
		let sentinel: WakeLockSentinel | null = null;
		const request = () =>
			navigator.wakeLock
				.request('screen')
				.then((s) => {
					if (active) sentinel = s;
					else void s.release();
				})
				.catch(() => {});
		// O navegador solta a trava quando a aba some; ao voltar, pede de novo.
		const onVisibility = () => {
			if (document.visibilityState === 'visible' && (!sentinel || sentinel.released)) void request();
		};
		void request();
		document.addEventListener('visibilitychange', onVisibility);
		return () => {
			active = false;
			document.removeEventListener('visibilitychange', onVisibility);
			sentinel?.release().catch(() => {});
		};
	});
	const points = (n: number) => n.toLocaleString('pt-BR');
	const isLastRound = $derived(game.round + 1 >= game.rounds);

	// Barras de cor: matiz em graus, saturação e brilho em %. O palpite guarda s e v em 0–1.
	const hueValue = $derived(Math.min(359, Math.round(game.guess.h)));
	const satValue = $derived(Math.round(game.guess.s * 100));
	const briValue = $derived(Math.round(game.guess.v * 100));
	const hsvCss = (h: number, s: number, v: number) => rgb8ToCss(hsvToRgb8({ h, s, v }));
	const satTrack = $derived(
		`linear-gradient(to right, ${hsvCss(game.guess.h, 0, game.guess.v)}, ${hsvCss(game.guess.h, 1, game.guess.v)})`
	);
	const briTrack = $derived(
		`linear-gradient(to right, ${hsvCss(game.guess.h, game.guess.s, 0)}, ${hsvCss(game.guess.h, game.guess.s, 1)})`
	);

	const roundScore = $derived(game.scores[game.round]);
	const roundGuess = $derived(game.guesses[game.round]);

	// Resumo: tocar numa linha abre a comparação grande daquela rodada num <dialog>.
	let detailIndex = $state<number | null>(null);
	const detail = $derived.by(() => {
		if (detailIndex === null || !game.plan) return null;
		const round = game.plan.rounds[detailIndex];
		const guess = game.guesses[detailIndex];
		const score = game.scores[detailIndex];
		if (!round || !guess || score === undefined) return null;
		return { number: detailIndex + 1, round, guess, score };
	});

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

{#snippet timerBar(prefix: string)}
	{#if game.remainingMs !== null && game.phaseMs}
		<div class="timer" role="timer">
			<span class="timer-fill" style:width={`${(game.remainingMs / game.phaseMs) * 100}%`}></span>
			<span class="timer-text">{prefix}{formatSeconds(game.remainingMs)}s</span>
		</div>
	{/if}
{/snippet}

<svelte:head>
	<title>{pageTitle(info.name)}</title>
</svelte:head>

<GameHeader
	title={info.name}
	color={info.color}
	confirmLeave={game.inMatch}
	leaveMessage="Vai sair mesmo? Essa partida se perde."
>
	{#if game.stage === 'playing'}
		<Chip>{game.screen === 'summary' ? 'Fim' : `${game.round + 1}/${game.rounds}`}</Chip>
	{/if}
</GameHeader>

<div class="stage">
	{#key screenKey}
		<div class="screen" {@attach settleTaps} in:screenIn out:screenOut>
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
					<fieldset class="modes">
						<legend class="label">Modo</legend>
						{#each MODES as mode (mode.id)}
							{@const selected = game.mode.id === mode.id}
							{@const demo = demos.get(mode.id)}
							<div class={['mode', { selected }]}>
								<label class="mode-choice">
									<input
										class="visually-hidden"
										type="radio"
										name="paleta-mode"
										value={mode.id}
										checked={selected}
										onchange={() => game.setMode(mode.id)}
									/>
									<span class="mode-dot" aria-hidden="true"></span>
									<span class="mode-text">
										<span class="mode-name">{mode.name}</span>
										<span class="mode-blurb">{mode.blurb}</span>
									</span>
								</label>
								{#if selected && demo}
									<div class="mode-demo" transition:listItem>
										<ModeDemo swatch={swatches[mode.id]} {demo} />
									</div>
								{/if}
							</div>
						{/each}
					</fieldset>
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
							track={HUE_TRACK}
							onchange={(n) => game.setRounds(n)}
						/>
					</div>
					<div class="actions">
						{#if game.screen === 'setup-solo'}
							<Button block onclick={() => game.startSolo()}>Começar</Button>
						{:else}
							<Button block onclick={() => game.createMatch()}>Criar código</Button>
						{/if}
						<Button block variant="white" onclick={() => goHome(() => game.back())}>Voltar</Button>
					</div>
				</section>
			{:else if game.screen === 'created' && game.code}
				<section class="flow">
					<Card>
						<div class="code-card">
							<p class="label">Código da partida</p>
							<p class="code">{game.code}</p>
							<p class="score-of">{game.mode.name} · {roundsText(game.rounds)}</p>
						</div>
					</Card>
					{#if canShare}
						<Button block variant="white" onclick={shareLink}>{copied ? 'Link copiado' : 'Mandar link'}</Button>
					{/if}
					<p class="lead">Todo mundo com o código? Contem 3, 2, 1 e toquem juntos.</p>
					<div class="actions">
						<Button block onclick={() => game.begin()}>Começar</Button>
						<Button block variant="white" onclick={() => goHome(() => game.back())}>Voltar</Button>
					</div>
				</section>
			{:else if game.screen === 'join'}
				<form class="flow" onsubmit={join}>
					<div class="field">
						<label class="label" for="paleta-code">Código da partida</label>
						<input
							id="paleta-code"
							class="code-input"
							bind:value={codeInput}
							autocapitalize="characters"
							autocomplete="off"
							spellcheck="false"
							maxlength="9"
							aria-invalid={game.codeError !== null}
							aria-describedby={game.codeError ? 'paleta-code-error' : undefined}
						/>
						{#if game.codeError}
							<Card color="orange" padding="md" id="paleta-code-error" role="alert">
								<p class="error">{CODE_ERRORS[game.codeError]}</p>
							</Card>
						{/if}
					</div>
					<div class="actions">
						<Button block type="submit">Entrar</Button>
						<Button block variant="white" onclick={() => goHome(() => game.back())}>Voltar</Button>
					</div>
				</form>
			{:else if game.screen === 'ready'}
				<section class="flow">
					<Card>
						<div class="code-card">
							<p class="label">Código {game.code}</p>
							<p class="big">{game.mode.name}</p>
							<p class="score-of">{roundsText(game.rounds)}</p>
						</div>
					</Card>
					<p class="lead">Todo mundo com o código? Contem 3, 2, 1 e toquem juntos.</p>
					<div class="actions">
						<Button block onclick={() => game.begin()}>Começar</Button>
						<Button block variant="white" onclick={() => goHome(() => game.back())}>Voltar</Button>
					</div>
				</section>
			{:else if game.screen === 'count'}
				{@const label = countdownLabel(game.remainingMs ?? 0)}
				<section class="count">
					{#key label}
						<p class={['count-box', label.length > 1 ? 'word' : 'number']}>{label}</p>
					{/key}
				</section>
			{:else if game.screen === 'show' && game.currentRound}
				{@const target = game.currentRound}
				<section class="round">
					{@render timerBar('')}
					<div class="fill">
						<Swatch color={rgb8ToCss(target.target)} item={target.item} size="big">
							<Chip>Decore essa cor</Chip>
						</Swatch>
					</div>
				</section>
			{:else if game.screen === 'adjust' && game.currentRound}
				<section class="round">
					{#if game.kind === 'code'}
						{@render timerBar('')}
					{:else}
						<p class="hint">Sem pressa. Trave quando achar que acertou.</p>
					{/if}
					{#if game.currentRound.label}
						<p class="round-label">{game.currentRound.label}</p>
					{/if}
					<div class="fill preview">
						<Swatch color={rgb8ToCss(game.guessRgb)} item={game.currentRound.item} size="big" />
					</div>
					<div class="sliders">
						<div class="field">
							<p class="slider-label" aria-hidden="true">Matiz</p>
							<ColorSlider
								value={hueValue}
								min={0}
								max={359}
								step={1}
								label="Matiz"
								valueText={`${hueValue} graus`}
								track={HUE_TRACK}
								disabled={game.locked}
								onchange={(h) => game.setGuess({ ...game.guess, h })}
							/>
						</div>
						<div class="field">
							<p class="slider-label" aria-hidden="true">Saturação</p>
							<ColorSlider
								value={satValue}
								min={0}
								max={100}
								step={1}
								label="Saturação"
								valueText={`${satValue}%`}
								track={satTrack}
								disabled={game.locked}
								onchange={(s) => game.setGuess({ ...game.guess, s: s / 100 })}
							/>
						</div>
						<div class="field">
							<p class="slider-label" aria-hidden="true">Brilho</p>
							<ColorSlider
								value={briValue}
								min={0}
								max={100}
								step={1}
								label="Brilho"
								valueText={`${briValue}%`}
								track={briTrack}
								disabled={game.locked}
								onchange={(v) => game.setGuess({ ...game.guess, v: v / 100 })}
							/>
						</div>
					</div>
					<Button block disabled={game.locked} onclick={() => game.lock()}>
						{game.locked ? 'Travada. Espere o tempo.' : 'Travar'}
					</Button>
				</section>
			{:else if game.screen === 'result' && game.currentRound && roundGuess && roundScore !== undefined}
				<section class="round">
					{#if game.kind === 'code'}
						{@render timerBar(isLastRound ? 'Resumo em ' : 'Próxima em ')}
					{/if}
					{#if game.currentRound.label}
						<p class="round-label">{game.currentRound.label}</p>
					{/if}
					<div class="pair">
						<div class="pair-item">
							<div class="pair-swatch">
								<Swatch color={rgb8ToCss(game.currentRound.target)} item={game.currentRound.item} size="big" />
							</div>
							<p class="pair-label">Era essa</p>
						</div>
						<div class="pair-item">
							<div class="pair-swatch">
								<Swatch color={rgb8ToCss(roundGuess)} item={game.currentRound.item} size="big" />
							</div>
							<p class="pair-label">Você fez</p>
						</div>
					</div>
					<Card color={scoreTier(roundScore)}>
						<div class="score">
							<p class="score-number">{points(roundScore)}</p>
							<p class="score-of">de 1.000</p>
							<p class="score-reaction">{scoreReaction(roundScore)}</p>
						</div>
					</Card>
					{#if game.kind === 'solo'}
						<div class="bottom">
							<Button block onclick={() => game.next()}>{isLastRound ? 'Ver resumo' : 'Próxima'}</Button>
						</div>
					{/if}
				</section>
			{:else if game.screen === 'summary' && game.plan}
				{@const plan = game.plan}
				<section class="flow">
					<Card color="yellow">
						<div class="score">
							<p class="score-of">Total</p>
							<p class="score-number">{points(game.total)}</p>
							<p class="score-of">de {points(game.rounds * 1000)}</p>
						</div>
					</Card>
					<p class="hint">Em cada linha: a cor certa à esquerda, a sua à direita. Toque numa linha pra ver maior.</p>
					<ol class="rows">
						{#each game.scores as score, i (i)}
							{@const round = plan.rounds[i]}
							{@const guess = game.guesses[i]}
							{#if round && guess}
								<li>
									<button type="button" class="row" aria-haspopup="dialog" onclick={() => (detailIndex = i)}>
										<span class="row-number">{i + 1}</span>
										<span class="mini-pair">
											<Swatch color={rgb8ToCss(round.target)} item={round.item} size="mini" />
											<Swatch color={rgb8ToCss(guess)} item={round.item} size="mini" />
										</span>
										{#if round.label}
											<span class="row-label">{round.label}</span>
										{/if}
										<span class="row-score">{points(score)}</span>
									</button>
								</li>
							{/if}
						{/each}
					</ol>
					<Button
						block
						onclick={() =>
							goHome(() => {
								detailIndex = null;
								game.playAgain();
							})}>Jogar de novo</Button
					>
					{#if detail}
						<!-- Esc e o gesto de voltar fecham pelo próprio <dialog>; o clique só cobre o fundo. -->
						<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
						<dialog
							class="detail"
							aria-labelledby="paleta-detail-title"
							{@attach (dialog) => dialog.showModal()}
							onclose={() => (detailIndex = null)}
							onclick={closeOnBackdrop}
						>
							<div class="detail-body" {@attach settleTaps}>
								<div class="detail-head" id="paleta-detail-title">
									<p class="label">Rodada {detail.number} de {game.rounds}</p>
									{#if detail.round.label}
										<p class="round-label">{detail.round.label}</p>
									{/if}
								</div>
								<div class="detail-pair">
									<div class="detail-item">
										<p class="pair-label">Era essa</p>
										<div class="detail-swatch">
											<Swatch color={rgb8ToCss(detail.round.target)} item={detail.round.item} size="big" />
										</div>
									</div>
									<div class="detail-item">
										<p class="pair-label">Você fez</p>
										<div class="detail-swatch">
											<Swatch color={rgb8ToCss(detail.guess)} item={detail.round.item} size="big" />
										</div>
									</div>
								</div>
								<Card color={scoreTier(detail.score)} padding="md">
									<div class="detail-score">
										<p class="detail-points">{points(detail.score)}</p>
										<div>
											<p class="score-of">de 1.000</p>
											<p class="detail-reaction">{scoreReaction(detail.score)}</p>
										</div>
									</div>
								</Card>
								<form method="dialog">
									<Button block type="submit">Fechar</Button>
								</form>
							</div>
						</dialog>
					{/if}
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
		text-wrap: balance;
	}

	/* Escolha de modo: cards com cara de botão; o escolhido fica amarelo e com a bolinha cheia. */
	.modes {
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
		margin: 0;
		padding: 0;
		border: 0;
	}

	.modes legend {
		margin-bottom: var(--space-2);
		padding: 0;
	}

	.mode {
		--dot-size: 1.25rem;
		background: var(--white);
		border: var(--border);
		border-radius: var(--radius);
		box-shadow: var(--shadow-sm);
	}

	.mode-choice {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		min-height: var(--tap-size);
		padding: var(--space-3) var(--space-4);
		cursor: pointer;
	}

	/* Prévia só no modo escolhido, alinhada ao texto. O espaço fica no padding para o slide levar junto. */
	.mode-demo {
		padding: 0 var(--space-4) var(--space-4) calc(var(--space-4) + var(--dot-size) + var(--space-3));
	}

	.mode.selected {
		background: var(--yellow);
	}

	.mode:has(input:focus-visible) {
		outline: 3px solid var(--ink);
		outline-offset: 3px;
	}

	.mode-dot {
		flex-shrink: 0;
		width: var(--dot-size);
		height: var(--dot-size);
		background: var(--white);
		border: var(--border-thin);
		border-radius: var(--radius-pill);
	}

	.selected .mode-dot {
		background: var(--ink);
		box-shadow: inset 0 0 0 3px var(--white);
	}

	.mode-text {
		display: flex;
		flex-direction: column;
	}

	.mode-name {
		font-size: var(--text-lg);
		font-weight: 700;
	}

	.mode-blurb {
		font-size: var(--text-sm);
		font-weight: 500;
	}

	@media (hover: hover) and (prefers-reduced-motion: no-preference) {
		.mode {
			transition:
				transform 150ms ease-out,
				box-shadow 150ms ease-out;
		}

		.mode:hover {
			transform: translate(-1px, -1px);
			box-shadow: var(--shadow-md);
		}
	}

	.code-card {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: var(--space-2);
		text-align: center;
	}

	.code {
		font-size: var(--text-display);
		font-weight: 700;
		line-height: 1;
		letter-spacing: 0.08em;
	}

	.code-input {
		min-height: var(--tap-size);
		padding: var(--space-3) var(--space-4);
		background: var(--white);
		border: var(--border);
		border-radius: var(--radius);
		color: var(--ink);
		font-size: var(--text-xl);
		font-weight: 700;
		letter-spacing: 0.08em;
		text-transform: uppercase;
	}

	.code-input:focus-visible {
		outline: 3px solid var(--blue);
		outline-offset: 3px;
	}

	.error {
		font-weight: 500;
	}

	.hint {
		color: var(--ink-soft);
		font-size: var(--text-sm);
	}

	/* Telas da rodada ocupam a altura toda: a cor cresce, o resto fica no tamanho natural. */
	.round {
		display: flex;
		flex: 1;
		flex-direction: column;
		gap: var(--space-4);
	}

	.fill {
		display: flex;
		flex: 1;
		min-height: 16rem;
	}

	/* A prévia do palpite cede espaço primeiro: barras e "Travar" precisam caber sem rolar. */
	.preview {
		min-height: 4rem;
	}

	.bottom {
		margin-top: auto;
	}

	/* Contagem "Prepare-se, 3, 2, 1" no meio da tela. */
	.count {
		display: grid;
		flex: 1;
		place-items: center;
		min-height: 20rem;
	}

	.count-box {
		display: grid;
		place-items: center;
		width: 13.75rem;
		height: 13.75rem;
		padding: var(--space-4);
		background: var(--yellow);
		border: var(--border);
		border-radius: var(--radius);
		box-shadow: var(--shadow-lg);
		font-weight: 700;
		line-height: 1;
		letter-spacing: -0.03em;
		text-align: center;
	}

	.word {
		font-size: var(--text-2xl);
	}

	.number {
		font-size: 7.5rem;
		font-variant-numeric: tabular-nums;
	}

	@media (prefers-reduced-motion: no-preference) {
		.count-box {
			animation: pop 220ms ease-out;
		}

		@keyframes pop {
			from {
				transform: scale(0.7);
			}
			to {
				transform: scale(1);
			}
		}
	}

	/* Barra de tempo: o número desce junto com o preenchimento. */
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

	.round-label {
		font-size: var(--text-xl);
		font-weight: 700;
		line-height: 1.1;
		text-align: center;
	}

	.sliders {
		display: flex;
		flex-direction: column;
		gap: var(--space-1);
	}

	.slider-label {
		font-size: var(--text-sm);
		font-weight: 500;
	}

	/* Celular baixo (ex.: iPhone SE com as barras do navegador): ajuste inteiro na tela, sem rolar. */
	@media (max-height: 700px) {
		.round {
			gap: var(--space-2);
		}

		.sliders .field {
			gap: var(--space-1);
		}

		.slider-label {
			line-height: 1.2;
		}

		.round-label {
			font-size: var(--text-lg);
		}
	}

	.pair {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: var(--space-3);
	}

	.pair-item {
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
	}

	.pair-swatch {
		display: flex;
		height: 8.125rem;
	}

	.pair-label {
		font-size: var(--text-sm);
		font-weight: 500;
		text-align: center;
	}

	.score {
		display: flex;
		flex-direction: column;
		align-items: center;
		text-align: center;
	}

	.score-number {
		font-size: var(--text-display);
		font-variant-numeric: tabular-nums;
		font-weight: 700;
		line-height: 1;
		letter-spacing: -0.03em;
	}

	.score-of {
		font-weight: 500;
	}

	.score-reaction {
		margin-top: var(--space-2);
		font-size: var(--text-lg);
		font-weight: 700;
	}

	.rows {
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
		margin: 0;
		padding: 0;
		list-style: none;
	}

	/* Linha do resumo: botão com cara de card (mesmo hover/active do Button). Abre o dialog da rodada. */
	.row {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		width: 100%;
		min-height: var(--tap-size);
		padding: var(--space-3) var(--space-4);
		background: var(--white);
		border: var(--border);
		border-radius: var(--radius);
		box-shadow: var(--shadow-sm);
		color: var(--ink);
		text-align: left;
		cursor: pointer;
		touch-action: manipulation;
		transition:
			transform 120ms ease-out,
			box-shadow 120ms ease-out;
	}

	@media (hover: hover) {
		.row:hover {
			box-shadow: var(--shadow-md);
		}
	}

	.row:active {
		box-shadow: none;
	}

	@media (prefers-reduced-motion: no-preference) and (hover: hover) {
		.row:hover {
			transform: translate(-1px, -1px);
		}
	}

	@media (prefers-reduced-motion: no-preference) {
		.row:active {
			transform: translate(2px, 2px);
		}
	}

	/* Comparação grande de uma rodada: as duas cores empilhadas, cada uma com a largura toda. */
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

	.detail-head {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: var(--space-1);
		text-align: center;
	}

	.detail-pair {
		display: flex;
		flex: 1;
		flex-direction: column;
		gap: var(--space-3);
		min-height: 0;
	}

	.detail-item {
		display: flex;
		flex: 1;
		flex-direction: column;
		gap: var(--space-1);
		min-height: 7rem;
	}

	.detail-swatch {
		display: flex;
		flex: 1;
		min-height: 0;
	}

	.detail-score {
		display: flex;
		align-items: center;
		gap: var(--space-4);
	}

	.detail-points {
		font-size: var(--text-2xl);
		font-variant-numeric: tabular-nums;
		font-weight: 700;
		line-height: 1;
	}

	.detail-reaction {
		font-weight: 700;
	}

	.row-label {
		overflow: hidden;
		font-weight: 500;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.row-number {
		min-width: 1.5rem;
		font-weight: 700;
	}

	/* Par em miniatura: a cor de fundo vira a linha de 2px entre as duas. */
	.mini-pair {
		display: flex;
		gap: 2px;
		overflow: hidden;
		background: var(--ink);
		border: var(--border-thin);
		border-radius: var(--radius-sm);
	}

	.row-score {
		margin-left: auto;
		font-size: var(--text-lg);
		font-variant-numeric: tabular-nums;
		font-weight: 700;
	}
</style>
