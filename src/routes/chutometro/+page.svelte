<script lang="ts">
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import Button from '#lib/components/Button.svelte';
	import Card from '#lib/components/Card.svelte';
	import Chip from '#lib/components/Chip.svelte';
	import FinalScoreboard from '#lib/components/FinalScoreboard.svelte';
	import GameHeader from '#lib/components/GameHeader.svelte';
	import Regua from '#lib/games/chutometro/Regua.svelte';
	import { STARTING_LIVES, formatValue, parseGuess, scoreEntries } from '#lib/games/chutometro/rules.ts';
	import type { ChutometroAction, ChutometroView, RoundEntry } from '#lib/games/chutometro/types.ts';
	import { getGame } from '#lib/games/index.ts';
	import { HISTORY_KEY, serializeHistory } from '#lib/games/se-passou/storage.ts';
	import { MAX_NAME_LENGTH, type MemberView } from '#lib/sala/protocol.ts';
	import { SALA_FATAL_TEXT, SalaSession } from '#lib/sala/session.svelte.ts';
	import { pageTitle } from '#lib/site.ts';
	import type { ScoreEntry } from '#lib/types.ts';
	import { formatAsOf } from '#lib/utils/format.ts';
	import { screenIn, screenOut, settleTaps } from '#lib/utils/motion.ts';
	import { readItem, writeItem } from '#lib/utils/storage.ts';

	const info = getGame('chutometro');
	const ROUTE = resolve('chutometro/');
	// Os getters só são chamados no navegador (ações e onMount), nunca no prerender.
	const local = () => localStorage;

	/** Ação do jogo sem o turn, que vem da pergunta na tela. */
	type Move = {
		[K in ChutometroAction['type']]: Omit<Extract<ChutometroAction, { type: K }>, 'turn'>;
	}[ChutometroAction['type']];

	const session = new SalaSession<ChutometroView>({
		gameId: 'chutometro',
		route: ROUTE,
		minPlayers: info.minPlayers,
		initialCarry: savedHistory
	});

	let guessInput = $state('');

	const snapshot = $derived(session.snapshot);
	const view = $derived(session.view);
	const host = $derived(session.host);
	const isHost = $derived(session.isHost);
	const hostName = $derived(session.hostName);
	const me = $derived(session.me);

	const screen = $derived.by(() => {
		if (session.screen === 'jogo' && view) {
			return view.phase === 'guessing' ? 'rodada' : view.phase === 'revealed' ? 'revelacao' : 'fim';
		}
		return session.screen;
	});

	/** Chave das transições: pergunta nova (inclusive ao pular) troca a tela. */
	const screenKey = $derived(
		(screen === 'rodada' || screen === 'revelacao') && view
			? `${screen}-${view.round}-${view.question.text}`
			: screen
	);

	const alive = $derived(view?.players.filter((p) => p.lives > 0) ?? []);
	const out = $derived(view?.players.filter((p) => p.lives === 0) ?? []);
	const missing = $derived(alive.filter((p) => !p.sent));
	const myPlayer = $derived(view?.players.find((p) => p.id === me?.id) ?? null);
	const canGuess = $derived(myPlayer !== null && myPlayer.lives > 0);
	const parsedGuess = $derived(parseGuess(guessInput));

	onMount(() => session.mount());

	// O anfitrião guarda o histórico de perguntas no aparelho, junto com o do Se passou.
	$effect(() => {
		const history = view?.history;
		if (history) writeItem(local, HISTORY_KEY, serializeHistory(history));
	});

	/** Histórico salvo neste aparelho, se houver; o servidor confere o conteúdo. */
	function savedHistory(): unknown {
		const raw = readItem(local, HISTORY_KEY);
		if (raw === null) return null;
		try {
			const data: unknown = JSON.parse(raw);
			return typeof data === 'object' && data !== null ? data : null;
		} catch {
			return null;
		}
	}

	function act(move: Move) {
		if (!view) return;
		session.send({ ...move, turn: view.turn });
	}

	function sendGuess(event: SubmitEvent) {
		event.preventDefault();
		if (parsedGuess === null || session.client?.status !== 'open') return;
		act({ type: 'guess', value: parsedGuess });
		guessInput = '';
	}

	function joinNames(names: string[]): string {
		if (names.length <= 1) return names.join('');
		return `${names.slice(0, -1).join(', ')} e ${names.at(-1)}`;
	}

	function revealNow() {
		const names = missing.map((p) => p.name);
		const message =
			names.length === alive.length
				? 'Revelar agora? Ninguém chutou, então ninguém perde vida.'
				: `Revelar agora? ${joinNames(names)} ${names.length === 1 ? 'perde' : 'perdem'} 1 vida.`;
		if (confirm(message)) act({ type: 'reveal' });
	}

	function skip() {
		const someoneSent = alive.some((p) => p.sent);
		if (!someoneSent || confirm('Pular a pergunta? Os chutes dessa rodada somem.')) act({ type: 'skip' });
	}

	function finish() {
		if (confirm('Encerrar a partida agora? O placar fica como está.')) session.sendRoom({ t: 'finish' });
	}

	function removeMember(member: Pick<MemberView, 'id' | 'name'>) {
		session.removeMember(member);
	}

	function start() {
		session.start();
	}

	function hearts(lives: number): string {
		return '♥'.repeat(lives) + '♡'.repeat(Math.max(0, STARTING_LIVES - lives));
	}

	function livesLabel(lives: number): string {
		return lives === 1 ? '1 vida' : `${lives} vidas`;
	}

	function entryText(entry: RoundEntry, unit?: string): string {
		if (entry.guess === null) return `${entry.name} não chutou`;
		if (entry.distance === 0) return `${entry.name} cravou: ${formatValue(entry.guess, unit)}`;
		return `${entry.name} chutou ${formatValue(entry.guess, unit)} e errou por ${formatValue(entry.distance ?? 0, unit)}`;
	}

	function entryColor(entry: RoundEntry): 'orange' | 'yellow' | 'white' {
		if (!entry.lostLife) return 'white';
		const player = view?.players.find((p) => p.id === entry.id);
		return player && player.lives === 0 ? 'orange' : 'yellow';
	}

	const finalEntries = $derived<ScoreEntry[]>(view ? scoreEntries(view.players) : []);

	function scoreText(entry: ScoreEntry): string {
		const player = view?.players.find((p) => p.name === entry.name);
		if (!player) return '';
		if (player.eliminatedRound === null) return `♥ ${player.lives}`;
		return player.left ? `desistiu na rodada ${player.eliminatedRound}` : `saiu na rodada ${player.eliminatedRound}`;
	}
</script>

<svelte:head>
	<title>{pageTitle(info.name)}</title>
</svelte:head>

<GameHeader
	title={info.name}
	color={info.color}
	confirmLeave={snapshot?.stage === 'playing' && me !== null}
	leaveMessage="Sair da sala? Na partida, isso conta como desistência."
	onleave={() => session.leave()}
>
	{#if session.client?.status === 'reconnecting'}
		<Chip color="orange">Reconectando…</Chip>
	{:else if view && snapshot?.stage === 'playing'}
		<Chip>Rodada {view.round}</Chip>
	{/if}
</GameHeader>

{#snippet noticeCard()}
	{#if session.notice}
		<Card color="orange" padding="md" role="alert">
			<p class="strong">{session.notice}</p>
		</Card>
	{/if}
{/snippet}

{#snippet hostAway()}
	{#if host && !host.connected && !isHost}
		<Card color="yellow" padding="md" role="status">
			<p class="strong">Esperando {host.name} voltar.</p>
		</Card>
	{/if}
{/snippet}

{#snippet members()}
	{#if snapshot}
		<section class="block" aria-labelledby="members-title">
			<h3 id="members-title">Quem tá na sala ({snapshot.members.length})</h3>
			<ul class="rows">
				{#each snapshot.members as member (member.id)}
					<li class={['row', { dim: !member.connected }]}>
						<span class="name">{member.name}</span>
						<span class="tags">
							{#if member.id === snapshot.hostId}<Chip color="yellow">anfitrião(ã)</Chip>{/if}
							{#if member.id === snapshot.me}<Chip color="blue">você</Chip>{/if}
							{#if !member.connected}<Chip color="orange">offline</Chip>{/if}
						</span>
						{#if isHost && member.id !== snapshot.me}
							<Button variant="white" onclick={() => removeMember(member)}>Tirar</Button>
						{/if}
					</li>
				{/each}
			</ul>
		</section>
	{/if}
{/snippet}

{#snippet questionCard(v: ChutometroView)}
	<Card>
		<div class="meta">
			<Chip color={v.question.categoryColor}>{v.question.categoryName}</Chip>
			{#if v.question.asOf}
				<Chip>atualizado em {formatAsOf(v.question.asOf)}</Chip>
			{/if}
			{#if v.restarted}
				<Chip color="orange">Recomeçou do zero</Chip>
			{/if}
		</div>
		<h2 class="question">{v.question.text}</h2>
	</Card>
{/snippet}

<div class="stage">
	{#key screenKey}
		<div class="screen" in:screenIn out:screenOut {@attach settleTaps}>
			{#if screen === 'inicio'}
				<section class="flow">
					<Card color="pink" padding="xl">
						<p class="lead">
							Cada um chuta no próprio celular. A régua mostra todo mundo e a resposta: quem ficar mais
							longe perde vida.
						</p>
					</Card>
					<div class="actions">
						<Button block onclick={() => session.openName()}>Criar sala</Button>
						<Button
							block
							variant="white"
							onclick={() => session.openCode()}>Entrar com código</Button
						>
					</div>
				</section>
			{:else if screen === 'codigo'}
				<form class="flow" onsubmit={(event) => session.submitCode(event)}>
					<div class="field">
						<label class="label" for="sala-code">Código da sala</label>
						<input
							id="sala-code"
							class="code-input"
							bind:value={session.codeInput}
							autocapitalize="characters"
							autocomplete="off"
							spellcheck="false"
							maxlength="9"
							enterkeyhint="go"
						/>
					</div>
					{@render noticeCard()}
					<div class="actions">
						<Button block type="submit">Entrar</Button>
						<Button block variant="white" onclick={() => session.goHome()}>Voltar</Button>
					</div>
				</form>
			{:else if screen === 'nome'}
				<form class="flow" onsubmit={(event) => session.submitName(event)}>
					<div class="field">
						<label class="label" for="sala-name">Seu nome</label>
						<input
							id="sala-name"
							class="text-input"
							bind:value={session.nameInput}
							maxlength={MAX_NAME_LENGTH}
							autocomplete="nickname"
							autocapitalize="words"
							enterkeyhint="done"
						/>
						<p class="hint">É assim que a galera vai te ver na sala.</p>
					</div>
					{@render noticeCard()}
					<div class="actions">
						<Button block type="submit">{session.client ? 'Entrar' : 'Criar sala'}</Button>
						<Button block variant="white" onclick={() => session.goHome()}>Voltar</Button>
					</div>
				</form>
			{:else if screen === 'conectando'}
				<section class="flow">
					<p class="lead" role="status">
						{session.client?.status === 'reconnecting' ? 'Sem conexão. Tentando de novo…' : 'Entrando na sala…'}
					</p>
					<Button block variant="white" onclick={() => session.goHome()}>Voltar</Button>
				</section>
			{:else if screen === 'erro' && session.fatal}
				<section class="flow">
					<Card color="orange" padding="xl" role="alert">
						<p class="big">{SALA_FATAL_TEXT[session.fatal]}</p>
					</Card>
					<div class="actions">
						{#if session.fatal === 'version'}
							<Button block onclick={() => location.reload()}>Recarregar</Button>
						{:else if session.fatal === 'removed' && session.lastCode}
							{@const code = session.lastCode}
							<Button block onclick={() => session.connect(code)}>Entrar de novo</Button>
						{/if}
						<Button block variant="white" onclick={() => session.goHome()}>Voltar pro início</Button>
					</div>
				</section>
			{:else if screen === 'espera' && snapshot}
				<section class="flow">
					{@render hostAway()}
					<Card>
						<div class="code-card">
							<p class="label">Sala</p>
							<p class="code">{snapshot.code}</p>
						</div>
					</Card>
					{#if session.canShare}
						<Button block variant="white" onclick={() => session.shareLink()}>
							{session.copied ? 'Link copiado' : 'Compartilhar link'}
						</Button>
					{/if}
					{@render members()}
					{@render noticeCard()}
					{#if isHost}
						<Button block disabled={snapshot.members.length < info.minPlayers} onclick={start}>Começar</Button>
						{#if snapshot.members.length < info.minPlayers}
							<p class="hint">Precisa de pelo menos {info.minPlayers} pessoas. Mande o link pra galera.</p>
						{/if}
					{:else}
						<p class="lead">Esperando {hostName} começar.</p>
					{/if}
				</section>
			{:else if screen === 'aguardando'}
				<section class="flow">
					{@render hostAway()}
					<Card color="blue" padding="xl">
						<p class="big">Partida em andamento. Você entra na próxima.</p>
					</Card>
					{@render members()}
				</section>
			{:else if screen === 'rodada' && view}
				<section class="flow">
					{@render hostAway()}
					{@render questionCard(view)}

					{#if !canGuess}
						<Card color="blue" padding="md">
							<p class="strong">Você tá fora. Assista aí.</p>
						</Card>
					{:else if view.myGuess !== null}
						<Card color="teal" padding="md">
							<p class="strong">Você chutou {formatValue(view.myGuess, view.question.unit)}</p>
						</Card>
					{:else}
						<form class="guess" onsubmit={sendGuess}>
							<label class="visually-hidden" for="guess">Seu chute</label>
							<div class="guess-row">
								<input
									id="guess"
									class="text-input"
									bind:value={guessInput}
									inputmode="decimal"
									autocomplete="off"
									placeholder="Seu chute"
									enterkeyhint="send"
									aria-describedby="guess-preview"
								/>
								{#if view.question.unit}<span class="unit">{view.question.unit}</span>{/if}
							</div>
							<p id="guess-preview" class="hint" aria-live="polite">
								{#if parsedGuess !== null}
									Seu chute: <strong>{formatValue(parsedGuess, view.question.unit)}</strong>
								{:else if guessInput.trim()}
									Só números. Use vírgula pra decimal (ex.: 3,5).
								{:else}
									Ninguém vê seu chute até revelar.
								{/if}
							</p>
							<Button block type="submit" disabled={parsedGuess === null || session.client?.status !== 'open'}>
								Enviar
							</Button>
						</form>
					{/if}

					<section class="block" aria-labelledby="sent-title">
						<h3 id="sent-title">Já chutaram ({alive.length - missing.length}/{alive.length})</h3>
						<ul class="rows">
							{#each alive as player (player.id)}
								<li class="row">
									<span class="status" aria-hidden="true">{player.sent ? '✓' : '…'}</span>
									<span class="name">{player.name}</span>
									<span class="visually-hidden">{player.sent ? 'já chutou' : 'ainda não chutou'}</span>
									<span class="hearts" role="img" aria-label={livesLabel(player.lives)}>
										{hearts(player.lives)}
									</span>
									{#if isHost && player.id !== snapshot?.me}
										<Button variant="white" onclick={() => removeMember(player)}>Tirar</Button>
									{/if}
								</li>
							{/each}
						</ul>
						{#if out.length > 0}
							<p class="hint">Fora: {joinNames(out.map((p) => p.name))}</p>
						{/if}
					</section>

					{@render noticeCard()}
					{#if isHost}
						<div class="actions">
							{#if missing.length > 0}
								<Button block variant="yellow" onclick={revealNow}>Revelar agora</Button>
							{/if}
							<Button block variant="white" onclick={skip}>Pular pergunta</Button>
							<Button block variant="white" onclick={finish}>Encerrar partida</Button>
						</div>
					{/if}
				</section>
			{:else if screen === 'revelacao' && view && view.result}
				{@const result = view.result}
				<section class="flow">
					{@render hostAway()}
					{@render questionCard(view)}
					<Card color="teal">
						<p class="label">Resposta</p>
						<p class="big">{formatValue(result.answer, view.question.unit)}</p>
					</Card>

					{#if result.entries.some((e) => e.guess !== null)}
						<Regua {result} unit={view.question.unit} />
					{/if}

					<ol class="rows">
						{#each result.entries as entry (entry.id)}
							<Card as="li" color={entryColor(entry)} padding="md">
								<p class="entry">{entryText(entry, view.question.unit)}</p>
								{#if entry.lostLife}
									{@const player = view.players.find((p) => p.id === entry.id)}
									<p class="strong">
										{#if player && player.lives === 0}
											Tá fora!
										{:else if player}
											Perdeu 1 vida. {player.lives === 1 ? 'Resta 1.' : `Restam ${player.lives}.`}
										{/if}
									</p>
								{/if}
							</Card>
						{/each}
					</ol>
					{#if result.losers.length === 0}
						<Card color="yellow" padding="md">
							<p class="strong">Empatou geral. Ninguém perde vida.</p>
						</Card>
					{/if}

					{@render noticeCard()}
					{#if isHost}
						<div class="footer">
							<Button block onclick={() => act({ type: 'next' })}>
								{alive.length <= 1 ? 'Ver quem ganhou' : 'Próxima pergunta'}
							</Button>
						</div>
						<Button block variant="white" onclick={finish}>Encerrar partida</Button>
					{:else}
						<p class="lead">Esperando {hostName} seguir.</p>
					{/if}
				</section>
			{:else if screen === 'fim' && view}
				<section class="flow">
					{@render hostAway()}
					<FinalScoreboard entries={finalEntries} formatScore={scoreText} onplayagain={isHost ? start : undefined} />
					{@render noticeCard()}
					{#if !isHost}
						<p class="lead">Esperando {hostName} começar outra.</p>
					{/if}
					{@render members()}
				</section>
			{/if}
		</div>
	{/key}
</div>

<style>
	.screen,
	.flow {
		display: flex;
		flex-direction: column;
		gap: var(--space-5);
	}

	.actions,
	.guess {
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
	}

	.field {
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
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

	.big {
		font-size: var(--text-2xl);
		font-weight: 700;
		line-height: 1.1;
		overflow-wrap: anywhere;
		font-variant-numeric: tabular-nums;
	}

	.strong {
		font-weight: 700;
	}

	.hint {
		color: var(--ink-soft);
		font-size: var(--text-sm);
	}

	h3 {
		font-size: var(--text-lg);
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

	.code-input,
	.text-input {
		min-width: 0;
		min-height: var(--tap-size);
		padding: var(--space-3) var(--space-4);
		background: var(--white);
		border: var(--border);
		border-radius: var(--radius);
		color: var(--ink);
		font-size: var(--text-base);
	}

	.code-input {
		font-size: var(--text-xl);
		font-weight: 700;
		letter-spacing: 0.08em;
		text-transform: uppercase;
	}

	.code-input:focus-visible,
	.text-input:focus-visible {
		outline: 3px solid var(--blue);
		outline-offset: 3px;
	}

	.text-input::placeholder {
		color: var(--ink-soft);
		opacity: 1;
	}

	.guess-row {
		display: flex;
		align-items: center;
		gap: var(--space-3);
	}

	.guess-row .text-input {
		flex: 1;
		font-size: var(--text-xl);
		font-weight: 700;
		font-variant-numeric: tabular-nums;
	}

	.unit {
		font-size: var(--text-lg);
		font-weight: 700;
	}

	.meta {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-2);
	}

	.question {
		font-size: var(--text-xl);
	}

	/* minmax(0, 1fr): sem isso a trilha cresce até o nome inteiro (nowrap) e a linha passa da tela. */
	.block {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--space-3);
	}

	.rows {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--space-2);
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.row {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		min-height: var(--tap-size);
		padding: var(--space-2) var(--space-4);
		background: var(--white);
		border: var(--border);
		border-radius: var(--radius);
	}

	.row.dim {
		background: var(--bg);
	}

	.name {
		flex: 1;
		min-width: 0;
		overflow: hidden;
		font-weight: 500;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.tags {
		display: flex;
		flex-wrap: wrap;
		justify-content: flex-end;
		gap: var(--space-1);
	}

	.status {
		width: 1.25rem;
		font-weight: 700;
		text-align: center;
	}

	.hearts {
		flex-shrink: 0;
		letter-spacing: 0.1em;
	}

	.entry {
		font-weight: 500;
		overflow-wrap: anywhere;
	}

	/* Fica grudado no rodapé para a ação estar sempre ao alcance. */
	.footer {
		position: sticky;
		bottom: max(var(--space-4), env(safe-area-inset-bottom));
	}
</style>
