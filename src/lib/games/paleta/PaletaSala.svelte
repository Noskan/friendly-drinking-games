<script lang="ts">
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import Button from '#lib/components/Button.svelte';
	import Card from '#lib/components/Card.svelte';
	import Chip from '#lib/components/Chip.svelte';
	import FinalScoreboard from '#lib/components/FinalScoreboard.svelte';
	import GameHeader from '#lib/components/GameHeader.svelte';
	import { getGame } from '#lib/games/index.ts';
	import { SalaSession } from '#lib/sala/session.svelte.ts';
	import SalaAguardando from '#lib/sala/ui/SalaAguardando.svelte';
	import SalaAnfitriaoFora from '#lib/sala/ui/SalaAnfitriaoFora.svelte';
	import SalaAviso from '#lib/sala/ui/SalaAviso.svelte';
	import SalaEntrada from '#lib/sala/ui/SalaEntrada.svelte';
	import SalaEspera from '#lib/sala/ui/SalaEspera.svelte';
	import SalaMembros from '#lib/sala/ui/SalaMembros.svelte';
	import type { ScoreEntry } from '#lib/types.ts';
	import { screenIn, screenOut, settleTaps } from '#lib/utils/motion.ts';
	import { getMode } from './catalog.ts';
	import Countdown from './Countdown.svelte';
	import MemorizeScreen from './MemorizeScreen.svelte';
	import ModePicker from './ModePicker.svelte';
	import { SALA_MIN_PLAYERS } from './modes.ts';
	import Mural from './Mural.svelte';
	import PaintScreen from './PaintScreen.svelte';
	import PickerField from './PickerField.svelte';
	import ResultPair from './ResultPair.svelte';
	import RoundDialog from './RoundDialog.svelte';
	import RoundRow from './RoundRow.svelte';
	import SettingsSummary from './SettingsSummary.svelte';
	import { preloadItems } from './swatches.ts';
	import { missingText, secondsText } from './text.ts';
	import {
		ADJUST_MS,
		NOTHING_SENT,
		recordSent,
		salaDuty,
		salaPhaseAt,
		SHOW_MS,
		TIME_STEP_MS,
		type SalaSent
	} from './timeline.ts';
	import TimerBar from './TimerBar.svelte';
	import type {
		Hsv,
		PaletaSalaAction,
		PaletaSalaClosedView,
		PaletaSalaSettings,
		PaletaSalaView
	} from './types.ts';

	// Paleta em sala: cada um pinta no próprio celular. A fase sai da hora do servidor (timeline.ts); este
	// componente só desenha a fase e manda o que o celular tem de mandar no prazo.
	interface Props {
		/** "Jogar sozinho": a página troca para o modo sozinho. */
		onsolo: () => void;
	}

	let { onsolo }: Props = $props();

	const info = getGame('paleta');
	const session = new SalaSession<PaletaSalaView>({
		gameId: 'paleta',
		route: resolve('paleta/'),
		minPlayers: SALA_MIN_PLAYERS
	});

	onMount(() => {
		const unmount = session.mount();
		return () => {
			clearTimeout(settingsTimer);
			unmount();
		};
	});

	const view = $derived(session.view);
	const open = $derived(view?.open ?? null);
	const nameOf = (id: string) => view?.players.find((p) => p.id === id)?.name ?? '';

	// Relógio: hora do servidor a cada quadro e a cada snapshot (o primeiro quadro de uma partida já sai
	// na fase certa).
	let frames = $state(0);
	const now = $derived.by(() => {
		void frames;
		void session.snapshot;
		return session.client?.serverNow() ?? 0;
	});
	const point = $derived(view ? salaPhaseAt(view, now) : null);

	/** No fim da partida o relógio segue até acabar o resultado da última rodada. */
	const ticking = $derived(
		session.screen === 'jogo' || (session.screen === 'fim' && view?.me != null && point?.phase === 'result')
	);
	$effect(() => {
		if (!ticking) return;
		let frame = requestAnimationFrame(function loop() {
			frames += 1;
			doDuty();
			frame = requestAnimationFrame(loop);
		});
		return () => cancelAnimationFrame(frame);
	});

	// Palpite: vale só para a rodada em que foi feito; sem mexer, é a posição inicial das barras.
	const roundKey = $derived(view && open ? `${view.startedAt}-${open.index}` : null);
	let painting = $state.raw<{ key: string; hsv: Hsv; locked: boolean } | null>(null);
	const mine = $derived(painting !== null && painting.key === roundKey ? painting : null);
	const guess = $derived<Hsv>(mine?.hsv ?? open?.start ?? { h: 0, s: 0.5, v: 0.5 });
	const locked = $derived(
		mine?.locked === true || (open !== null && view?.me != null && open.locked.includes(view.me))
	);
	const missing = $derived(
		view && open
			? view.players.filter((p) => !p.left && !open.locked.includes(p.id) && !(locked && p.id === view.me))
			: []
	);

	function paint(hsv: Hsv) {
		if (!roundKey || locked || point?.phase !== 'adjust') return;
		painting = { key: roundKey, hsv, locked: false };
	}

	function lock() {
		if (!roundKey || !open || locked || point?.phase !== 'adjust') return;
		const hsv = guess;
		const action: PaletaSalaAction = { type: 'lock', round: open.index, guess: hsv };
		if (session.send(action)) painting = { key: roundKey, hsv, locked: true };
	}

	// O que o celular manda sozinho: o palpite no prazo e o aviso para fechar a rodada. Um "Travar" que se
	// perdeu na rede também é refeito aqui, porque o servidor ainda não mostra o palpite.
	let sent: SalaSent = NOTHING_SENT;
	function doDuty() {
		if (!view) return;
		const duty = salaDuty(view, now, sent);
		if (!duty) return;
		const action: PaletaSalaAction = duty.type === 'lock' ? { ...duty, guess } : duty;
		if (session.sendRoom({ t: 'game', action })) sent = recordSent(view, now, sent, duty);
	}

	// A figura da rodada começa a baixar na contagem (ou já no resultado da anterior).
	$effect(() => {
		if (view && open) preloadItems(view.mode, [open.item]);
	});

	// Escolhas do anfitrião: a tela usa o rascunho na hora e a sala recebe no máximo uma a cada 250ms.
	const SETTINGS_EVERY_MS = 250;
	let draft = $state.raw<PaletaSalaSettings | null>(null);
	let settingsTimer: ReturnType<typeof setTimeout> | undefined;
	const roomSettings = $derived((session.snapshot?.settings as PaletaSalaSettings | undefined) ?? null);
	const settings = $derived((session.isHost ? draft : null) ?? roomSettings);
	// A sala confirmou: daqui em diante vale o que ela diz (outra sala, outro anfitrião).
	$effect(() => {
		if (draft && roomSettings && sameSettings(draft, roomSettings)) draft = null;
	});
	const memberCount = $derived(session.snapshot?.members.length ?? 0);

	function sameSettings(a: PaletaSalaSettings, b: PaletaSalaSettings): boolean {
		return a.mode === b.mode && a.rounds === b.rounds && a.showMs === b.showMs && a.adjustMs === b.adjustMs;
	}

	function change(patch: Partial<PaletaSalaSettings>) {
		if (!settings) return;
		const next = { ...settings, ...patch };
		draft = { ...next, rounds: Math.min(next.rounds, getMode(next.mode).maxRounds) };
		settingsTimer ??= setTimeout(() => {
			settingsTimer = undefined;
			if (draft) session.sendRoom({ t: 'settings', settings: draft });
		}, SETTINGS_EVERY_MS);
	}

	/** No fim da partida, o anfitrião abre as escolhas de novo antes de recomeçar. */
	let editing = $state(false);

	function start() {
		if (session.client?.status !== 'open' || !settings) return;
		clearTimeout(settingsTimer);
		settingsTimer = undefined;
		session.start(settings);
		draft = null;
		editing = false;
	}

	function finish() {
		if (confirm('Encerrar a partida agora? A rodada que tá começando não conta.')) {
			session.sendRoom({ t: 'finish' });
		}
	}

	const screen = $derived.by(() => {
		const s = session.screen;
		if (s === 'fim' && editing && session.isHost) return 'ajustes';
		if (!view || !point || (s !== 'jogo' && s !== 'fim')) return s;
		// Quem entrou no meio não tem rodada para ver: vai direto para o placar.
		if (s === 'fim' && view.me === null) return 'summary';
		// Esperar os últimos palpites dura um instante: a tela de pintar fica, só que travada.
		return point.phase === 'revealing' ? 'adjust' : point.phase;
	});
	const inRound = $derived(screen === 'count' || screen === 'show' || screen === 'adjust' || screen === 'result');
	const screenKey = $derived(inRound ? `${screen}-${view?.startedAt}-${point?.round}` : screen);

	const points = (n: number) => n.toLocaleString('pt-BR');
	const result = $derived(point?.phase === 'result' ? (view?.closed[point.round] ?? null) : null);
	const myResult = (round: PaletaSalaClosedView) => round.results.find((r) => r.id === view?.me) ?? null;
	const muralEntries = (round: PaletaSalaClosedView) =>
		round.results.map((r) => ({ ...r, name: nameOf(r.id), me: r.id === view?.me }));

	const finalEntries = $derived<ScoreEntry[]>(
		view?.totals?.map(({ id, score }) => ({ name: nameOf(id), score })) ?? []
	);

	// "Suas rodadas": tocar numa linha abre o resultado daquela rodada (só nesta partida).
	let detailOn = $state.raw<{ match: number; index: number } | null>(null);
	const detail = $derived(
		view && detailOn?.match === view.startedAt ? (view.closed[detailOn.index] ?? null) : null
	);
</script>

<GameHeader
	title={info.name}
	color={info.color}
	confirmLeave={session.snapshot?.stage === 'playing' && view !== null && view.me !== null}
	leaveMessage="Sair da sala? Na partida, isso conta como desistência."
	onleave={() => session.leave()}
>
	{#if session.client?.status === 'reconnecting'}
		<Chip color="orange">Reconectando…</Chip>
	{:else if inRound && view && point}
		<Chip>{point.round + 1}/{view.rounds}</Chip>
	{:else if screen === 'summary'}
		<Chip>Fim</Chip>
	{/if}
</GameHeader>

{#snippet hostSettings()}
	{#if settings}
		<ModePicker
			mode={settings.mode}
			rounds={settings.rounds}
			onmode={(mode) => change({ mode })}
			onrounds={(rounds) => change({ rounds })}
		>
			{#snippet extra()}
				{#if getMode(settings.mode).timings.showMs > 0}
					<PickerField
						label="Tempo pra memorizar"
						value={settings.showMs}
						min={SHOW_MS.min}
						max={SHOW_MS.max}
						step={TIME_STEP_MS}
						text={secondsText(settings.showMs)}
						onchange={(showMs) => change({ showMs })}
					/>
				{/if}
				<PickerField
					label="Tempo pra pintar"
					value={settings.adjustMs}
					min={ADJUST_MS.min}
					max={ADJUST_MS.max}
					step={TIME_STEP_MS}
					text={secondsText(settings.adjustMs)}
					onchange={(adjustMs) => change({ adjustMs })}
				/>
			{/snippet}
		</ModePicker>
		{@render startButton('Começar')}
	{/if}
{/snippet}

{#snippet startButton(text: string)}
	<Button block disabled={memberCount < SALA_MIN_PLAYERS} onclick={start}>{text}</Button>
	{#if memberCount < SALA_MIN_PLAYERS}
		<p class="hint">Precisa de pelo menos {SALA_MIN_PLAYERS} pessoas. Mande o link pra galera.</p>
	{/if}
{/snippet}

{#snippet roundResult(round: PaletaSalaClosedView)}
	{@const own = myResult(round)}
	{#if view && own}
		<ResultPair
			mode={view.mode}
			target={round.target}
			guess={own.guess}
			item={round.item}
			guessLabel={`Você fez · ${own.position}º de ${round.results.length}`}
			position={own.position}
		/>
	{/if}
	{#if view}
		<Mural mode={view.mode} item={round.item} entries={muralEntries(round)} />
	{/if}
{/snippet}

<div class="stage">
	{#key screenKey}
		<div class="screen" {@attach settleTaps} in:screenIn out:screenOut>
			{#if screen === 'inicio' || screen === 'codigo' || screen === 'nome' || screen === 'conectando' || screen === 'erro'}
				<SalaEntrada {session}>
					{#snippet intro()}
						<Card color={info.color} padding="xl">
							<p class="lead">
								Todo mundo pinta a mesma cor de cabeça, cada um no próprio celular. Depois vocês veem quem
								chegou perto e quem viajou.
							</p>
						</Card>
					{/snippet}
					{#snippet extra()}
						<Button block variant="white" onclick={onsolo}>Jogar sozinho</Button>
					{/snippet}
				</SalaEntrada>
			{:else if screen === 'espera'}
				<SalaEspera {session}>
					{#snippet actions()}
						{#if session.isHost}
							{@render hostSettings()}
						{:else if settings}
							<SettingsSummary {settings} />
							<p class="lead">Esperando {session.hostName} começar.</p>
						{/if}
					{/snippet}
				</SalaEspera>
			{:else if screen === 'ajustes'}
				<section class="flow">
					{@render hostSettings()}
					<SalaAviso {session} />
					<Button block variant="white" onclick={() => (editing = false)}>Voltar pro placar</Button>
				</section>
			{:else if screen === 'aguardando'}
				<SalaAguardando {session} text="Partida em andamento. Você entra na próxima." />
			{:else if screen === 'count' && point}
				<Countdown remainingMs={point.remainingMs} />
			{:else if screen === 'show' && view && open?.target && point}
				<MemorizeScreen mode={view.mode} target={open.target} item={open.item}>
					{#snippet timer()}
						<TimerBar remainingMs={point.remainingMs} totalMs={point.totalMs ?? 0} />
					{/snippet}
				</MemorizeScreen>
			{:else if screen === 'adjust' && view && open && point}
				{@const revealing = point.phase === 'revealing'}
				<PaintScreen
					mode={view.mode}
					item={open.item}
					label={open.label}
					{guess}
					locked={locked || revealing}
					lockText={revealing ? 'Revelando…' : 'Travada. Esperando o resto.'}
					onguess={paint}
					onlock={lock}
				>
					{#snippet top()}
						<TimerBar remainingMs={point.remainingMs} totalMs={view.adjustMs} />
					{/snippet}
					{#snippet below()}
						<p class="missing">{revealing ? '' : missingText(missing.map((p) => p.name))}</p>
						<SalaAviso {session} />
					{/snippet}
				</PaintScreen>
			{:else if screen === 'result' && view && point && result}
				<section class="result">
					<TimerBar
						remainingMs={point.remainingMs}
						totalMs={point.totalMs ?? 0}
						prefix={open ? 'Próxima em ' : 'Placar em '}
					/>
					{#if result.label}
						<p class="round-label">{result.label}</p>
					{/if}
					{@render roundResult(result)}
					{#if session.isHost && open}
						<Button block variant="white" onclick={finish}>Encerrar partida</Button>
					{/if}
				</section>
			{:else if screen === 'summary' && view}
				{@const match = view.startedAt}
				<section class="flow">
					<SalaAnfitriaoFora {session} />
					<FinalScoreboard
						entries={finalEntries}
						formatScore={(entry) => points(entry.score)}
						me={view.me === null ? undefined : nameOf(view.me)}
					/>
					{#if view.closed.length > 0}
						<p class="hint">Dava pra fazer {points(view.closed.length * 1000)} pontos.</p>
					{/if}
					<SalaAviso {session} />
					{#if session.isHost}
						<div class="actions">
							{@render startButton('Jogar de novo')}
							<Button block variant="white" onclick={() => (editing = true)}>Trocar modo ou tempos</Button>
						</div>
					{:else}
						<p class="lead">Esperando {session.hostName} começar outra.</p>
					{/if}
					{#if view.me !== null && view.closed.length > 0}
						<section class="block" aria-labelledby="my-rounds-title">
							<h3 id="my-rounds-title">Suas rodadas</h3>
							<p class="hint">A cor certa à esquerda, a sua à direita. Toque numa rodada pra ver a de todo mundo.</p>
							<ol class="rows">
								{#each view.closed as round (round.index)}
									{@const own = myResult(round)}
									{#if own}
										<RoundRow
											mode={view.mode}
											number={round.index + 1}
											target={round.target}
											guess={own.guess}
											item={round.item}
											label={round.label}
											onclick={() => (detailOn = { match, index: round.index })}
										>
											{#snippet trailing()}{own.position}º{/snippet}
										</RoundRow>
									{/if}
								{/each}
							</ol>
						</section>
					{/if}
					<SalaMembros {session} />
					{#if detail}
						<RoundDialog labelledby="paleta-round-title" onclose={() => (detailOn = null)}>
							<div class="detail-head" id="paleta-round-title">
								<p class="label">Rodada {detail.index + 1} de {view.rounds}</p>
								{#if detail.label}
									<p class="round-label">{detail.label}</p>
								{/if}
							</div>
							<div class="detail-body">
								{@render roundResult(detail)}
							</div>
						</RoundDialog>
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

	.result {
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
	}

	.actions,
	.block {
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
	}

	.label {
		font-size: var(--text-sm);
		font-weight: 700;
		text-transform: uppercase;
		letter-spacing: 0.06em;
	}

	.lead {
		font-size: var(--text-lg);
		font-weight: 500;
	}

	.hint {
		color: var(--ink-soft);
		font-size: var(--text-sm);
	}

	h3 {
		font-size: var(--text-lg);
	}

	.round-label {
		font-size: var(--text-xl);
		font-weight: 700;
		line-height: 1.1;
		text-align: center;
	}

	/* Altura fixa de uma linha: a lista encolhe enquanto a pessoa arrasta as barras, e nada pode pular. */
	.missing {
		height: 1.5em;
		overflow: hidden;
		font-weight: 500;
		line-height: 1.5;
		text-align: center;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.rows {
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.detail-head {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: var(--space-1);
		text-align: center;
	}

	.detail-body {
		display: flex;
		flex: 1;
		flex-direction: column;
		gap: var(--space-3);
	}
</style>
