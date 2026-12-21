<script lang="ts">
	import type { Snippet } from 'svelte';
	import Button from '#lib/components/Button.svelte';
	import Card from '#lib/components/Card.svelte';
	import { MAX_NAME_LENGTH } from '../protocol.ts';
	import { SALA_FATAL_TEXT, type SalaSession } from '../session.svelte.ts';
	import SalaAviso from './SalaAviso.svelte';

	interface Props {
		session: SalaSession<unknown>;
		/** Card de abertura do jogo, no início. */
		intro: Snippet;
		/** Botões a mais no início, depois de "Entrar com código". */
		extra?: Snippet;
	}

	let { session, intro, extra }: Props = $props();
</script>

{#if session.screen === 'inicio'}
	<section class="flow">
		{@render intro()}
		<div class="actions">
			<Button block onclick={() => session.openName()}>Criar sala</Button>
			<Button block variant="white" onclick={() => session.openCode()}>Entrar com código</Button>
			{@render extra?.()}
		</div>
	</section>
{:else if session.screen === 'codigo'}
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
		<SalaAviso {session} />
		<div class="actions">
			<Button block type="submit">Entrar</Button>
			<Button block variant="white" onclick={() => session.goHome()}>Voltar</Button>
		</div>
	</form>
{:else if session.screen === 'nome'}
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
		<SalaAviso {session} />
		<div class="actions">
			<Button block type="submit">{session.client ? 'Entrar' : 'Criar sala'}</Button>
			<Button block variant="white" onclick={() => session.goHome()}>Voltar</Button>
		</div>
	</form>
{:else if session.screen === 'conectando'}
	<section class="flow">
		<p class="lead" role="status">
			{#if session.switching}
				Trocando de jogo…
			{:else if session.client?.status === 'reconnecting'}
				Sem conexão. Tentando de novo…
			{:else}
				Entrando na sala…
			{/if}
		</p>
		{#if !session.switching}
			<Button block variant="white" onclick={() => session.goHome()}>Voltar</Button>
		{/if}
	</section>
{:else if session.screen === 'erro' && session.fatal}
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
{/if}

<style>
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
	}

	.hint {
		color: var(--ink-soft);
		font-size: var(--text-sm);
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
</style>
