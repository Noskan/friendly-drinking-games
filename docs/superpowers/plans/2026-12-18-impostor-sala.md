# Impostor na sala — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Impostor jogável em sala (cada um no seu celular, votação no app), mantendo o modo de 1 celular, e as
telas de sala do Chutômetro viradas peças reaproveitáveis.

**Architecture:** `SalaSession` (classe com runes) + componentes em `src/lib/sala/ui/` tiram da página do
Chutômetro tudo o que é da sala. O Impostor ganha um `GameModule` puro (`module.ts`) em que cada rodada é uma
partida da sala (`carry` leva rodada, `turn` e pares usados; `settings` leva quem fica de fora). A página
`impostor/` monta `ImpostorSala` ou `ImpostorLocal` (o modo de hoje, movido sem mudança).

**Tech Stack:** SvelteKit 3, Svelte 5 (runes), TypeScript estrito, PartyServer/Durable Objects, `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-18-impostor-sala-design.md`

## Global Constraints

- Regras do `CLAUDE.md`: só runes (nada de `export let`, `$:`, stores, `on:click`, `<slot>`); imports `#lib/...`
  com extensão; links com `resolve`; só tokens de `src/app.css`; alvos ≥ `var(--tap-size)`; telas em `.stage` +
  `{#key}` + `in:screenIn out:screenOut`, com `{@attach settleTaps}` em telas de sala (como o Chutômetro).
- Copy: imperativo de "você" ("Toque", "Escolha"), plural para o grupo; informal ("pro", "tá").
- O que o servidor importa (`src/lib/sala/*.ts` menos `client.svelte.ts` e `session.svelte.ts`;
  `src/lib/games/impostor/module.ts`, `deal.ts`, `votes.ts`, `types.ts`) não importa Svelte, `$app`,
  `#lib/components` nem JSON. Só `server/modules.ts` importa `impostorData` (via `logic.ts`).
- Estado do módulo em JSON puro (sem `undefined`, `Map`, `Date`). Funções do módulo nunca lançam por entrada da
  rede: ação inválida devolve `{ ok: false, reason }`.
- `PROTOCOL_VERSION` **não** sobe (adicionar `'impostor'` é compatível).
- Chutômetro e modo de 1 celular do Impostor: **nenhuma mudança visível** (comportamento, telas, copy).
- Antes de dar uma tarefa por concluída: `npm run check` e `npm run build` (e os testes da tarefa).
- Branch de trabalho: `impostor-sala`, a partir da `main`.

## Review Focus

1. **Celular que recarrega ou reconecta no meio da votação** deve voltar para a tela certa com o voto vindo do
   servidor ("Você votou em X"), sem seleção local presa. Teste: Task 4 (`view.myVote` persiste); verificação
   manual com recarga: Task 7.
2. **Toque duplo** em "Outro par", "Hora de votar", "Votar em X" e "Próxima rodada" não pode gerar duas ações.
   Teste: `turn` velho recusado (Tasks 4 e 5); `settleTaps` e conferência manual: Tasks 7 e 8.
3. **Quem fica de fora vazando para a rodada seguinte** (as `settings` ficam guardadas na sala). Teste: Task 5
   (`start` ignora `outId` inválido); a UI manda `settings` antes de todo `start`: Task 7.
4. **Anfitrião que fica de fora** continua com "Hora de votar", "Revelar agora" e "Cancelar rodada", e não vê
   votos. Teste: Task 5 (anfitrião de fora abre a votação); conferência manual: Task 8.
5. **Jogador offline quando a rodada começa** recebe palavra e nunca vota: a revelação automática espera;
   "Revelar agora" resolve; tirá-lo da sala cai no `leave` e revela se o resto já votou. Teste: Task 4
   (`leave` com o resto já votado); conferência manual: Task 7.

---

### Task 1: `SalaSession` e o script do Chutômetro

**Files:**
- Create: `src/lib/sala/session.svelte.ts`
- Modify: `src/routes/chutometro/+page.svelte` (script, linhas ~25–325, e as referências no markup)

**Interfaces:**
- Consumes: `SalaClient` (`#lib/sala/client.svelte.ts`), `generateRoomCode`/`normalizeRoomCode`,
  `loadClientId`/`loadName`/`saveName`, `MAX_MEMBERS`/`MAX_NAME_LENGTH`/`RoomErrorCode`/`ClientMessage`/
  `MemberView`/`RoomGameId`, `keepScreenOn`, `replaceState` de `$app/navigation`.
- Produces:
  ```ts
  export type SalaScreen = 'erro' | 'inicio' | 'codigo' | 'nome' | 'conectando' | 'espera' | 'aguardando' | 'jogo' | 'fim';
  export type SalaFatal = Extract<RoomErrorCode, 'not-found' | 'version' | 'replaced' | 'removed'>;
  export const SALA_FATAL_TEXT: Record<SalaFatal, string>; // textos de hoje (FATAL_TEXT)
  export interface SalaSessionOptions {
  	gameId: RoomGameId;
  	route: string;          // resolve('<rota>/')
  	minPlayers: number;
  	initialCarry?: () => unknown; // mandado no `carry` ao criar a sala
  }
  export class SalaSession<View> {
  	constructor(options: SalaSessionOptions); // criar durante a inicialização do componente
  	readonly minPlayers: number;
  	client: SalaClient<View> | null;          // $state
  	fatal: SalaFatal | null; lastCode: string | null; notice: string | null;
  	nameInput: string; codeInput: string; canShare: boolean; copied: boolean;
  	readonly snapshot; view: View | null; me; host; isHost: boolean; hostName: string; inRoom: boolean; // $derived
  	readonly screen: SalaScreen;              // $derived
  	mount(): () => void;                      // para onMount: lê o hash, detecta compartilhar; devolve a limpeza
  	connect(code: string, create?: boolean): void;
  	goHome(): void; openName(): void; openCode(): void;
  	submitName(event: SubmitEvent): void; submitCode(event: SubmitEvent): void;
  	leave(): void;
  	start(settings?: unknown): void;          // limpa o aviso; com settings, manda {t:'settings'} antes de {t:'start'}
  	sendRoom(msg: ClientMessage): boolean;
  	send(action: unknown): boolean;           // {t:'game', action}; false põe "Sem conexão. Tente de novo quando voltar."
  	removeMember(member: Pick<MemberView, 'id' | 'name'>): void; // confirm(`Tirar ${name} da sala?`)
  	shareLink(): Promise<void>;
  	clearNotice(): void;
  }
  ```

- [ ] **Step 1: Criar a branch**

```bash
git switch -c impostor-sala
```

- [ ] **Step 2: Implementar `SalaSession` em `src/lib/sala/session.svelte.ts`**

Mover da página do Chutômetro, sem mudar comportamento: estado local, `connect`, `handleError` (privado, com
o `confirm` de `name-offline` e o `taken` que sorteia outro código), `goHome`, `openName`, `submitName`,
`submitCode`, `leave`, `shareLink`, `setHash`. `openCode()` = `notice = null; localScreen = 'codigo'`.
O aviso `not-enough` vira `` `Precisa de pelo menos ${minPlayers} pessoas pra começar.` ``. O histórico do
Chutômetro entra por `initialCarry` no lugar de `savedHistory()`. No construtor, um
`$effect(() => { if (this.inRoom) return keepScreenOn(); })`. `screen`:

```ts
if (fatal) 'erro'; else if (!client) localScreen; else if (!snapshot) 'conectando';
else if (!me) joinName !== null ? 'conectando' : 'nome';
else if (stage === 'lobby') 'espera'; else if (stage === 'ended') 'fim';
else if (me.waiting || !view) 'aguardando'; else 'jogo';
```

- [ ] **Step 3: Chutômetro usa a sessão**

`const session = new SalaSession<ChutometroView>({ gameId: 'chutometro', route: ROUTE, minPlayers: info.minPlayers, initialCarry: savedHistory })`;
`onMount(() => session.mount())`. A tela vira
`session.screen === 'jogo' ? (view.phase === 'guessing' ? 'rodada' : view.phase === 'revealed' ? 'revelacao' : 'fim') : session.screen`
(o `screenKey` continua igual). `act()` usa `session.send`; `finish()` usa
`session.sendRoom({ t: 'finish' })` com o `confirm` de hoje; `start()` vira `session.start()`. O efeito que
grava o histórico fica na página. Markup troca `notice` → `session.notice`, `bind:value={nameInput}` →
`bind:value={session.nameInput}` etc.

- [ ] **Step 4: Verificar**

Run: `npm run check && npm run build && npm run sala:test`
Expected: 0 erros no check, build ok, testes passando.

Run (dois terminais): `npm run server:dev` e `npm run server:smoke`
Expected: smoke termina sem erro.

No navegador (`npm run dev`, dois perfis/navegadores diferentes, pois o id do aparelho fica no
`localStorage`): criar sala, entrar com código e por link, nome repetido, tirar alguém, sair, recarregar no
meio, jogar até o fim e "Jogar de novo". Tudo igual ao de antes.

- [ ] **Step 5: Commit**

```bash
git add src/lib/sala/session.svelte.ts src/routes/chutometro/+page.svelte
git commit -m "refactor(sala): SalaSession com a conexão e o fluxo de entrada"
```

---

### Task 2: Componentes de sala

**Files:**
- Create: `src/lib/sala/ui/SalaEntrada.svelte`, `SalaEspera.svelte`, `SalaMembros.svelte`, `SalaAviso.svelte`,
  `SalaAnfitriaoFora.svelte`, `SalaAguardando.svelte`
- Modify: `src/routes/chutometro/+page.svelte` (markup e CSS das telas de sala), `CLAUDE.md`

**Interfaces:**
- Consumes: `SalaSession` (Task 1).
- Produces (todas com `session: SalaSession<any>` ou `generics="V"`, o que o `svelte-check` aceitar):
  - `SalaEntrada { session; intro: Snippet; extra?: Snippet }`: telas `inicio | codigo | nome | conectando | erro`
    conforme `session.screen`; `extra` vai depois de "Entrar com código" no início.
  - `SalaEspera { session; actions?: Snippet }`: anfitrião fora, código grande, "Compartilhar link"/"Link
    copiado", membros, aviso; sem `actions`, o "Começar" de hoje (desabilitado abaixo de `session.minPlayers`,
    com a dica) e, para os outros, "Esperando {hostName} começar.".
  - `SalaMembros { session }`: "Quem tá na sala (N)", chips anfitrião(ã)/você/offline, "Tirar".
  - `SalaAviso { session }`: card laranja com `session.notice` (`role="alert"`).
  - `SalaAnfitriaoFora { session }`: card amarelo "Esperando {host.name} voltar." (`role="status"`).
  - `SalaAguardando { session; text: string }`: anfitrião fora + card azul com `text` + membros.

- [ ] **Step 1: Criar os componentes**

Marcação e copy copiadas das telas de hoje do Chutômetro (`inicio`, `codigo`, `nome`, `conectando`, `erro`,
`espera`, `aguardando` e os snippets `noticeCard`, `hostAway`, `members`). Cada componente leva o CSS das
classes que usa (`.flow`, `.actions`, `.field`, `.label`, `.code-card`, `.code`, `.code-input`, `.text-input`,
`.block`, `.rows`, `.row`, `.dim`, `.name`, `.tags`...).

- [ ] **Step 2: Chutômetro monta os componentes**

`{#if ['inicio','codigo','nome','conectando','erro'].includes(screen)}<SalaEntrada {session} intro={...} />`,
`espera` → `<SalaEspera {session} />`, `aguardando` →
`<SalaAguardando {session} text="Partida em andamento. Você entra na próxima." />`; `rodada`, `revelacao` e
`fim` usam `SalaAviso`, `SalaAnfitriaoFora` e `SalaMembros` no lugar dos snippets. Apagar da página os
snippets e o CSS que só as telas movidas usavam (o que a lista "Já chutaram" ainda usa fica).

- [ ] **Step 3: CLAUDE.md**

Na Estrutura, sob `sala/`: `session.svelte.ts  # SalaSession: conexão, entrada, avisos, tela acesa (só do
site)` e `ui/  # telas comuns de sala (entrada, espera, membros, avisos, aguardando)`. Em "Como adicionar um
jogo de sala", passo 4: a página cria uma `SalaSession` e monta `#lib/sala/ui/`; telas de sala nunca são
reescritas na página. Na regra do que o servidor importa, excluir também `session.svelte.ts` e `ui/`.

- [ ] **Step 4: Verificar**

Run: `npm run check && npm run build && npm run sala:test`
Expected: tudo passando.
Repetir a conferência manual da Task 1 (dois perfis). Comparar lado a lado com a `main` (`git stash` ou outra
worktree) as telas de início, código, nome, erro "Essa sala não existe", espera e aguardando: iguais.

- [ ] **Step 5: Commit**

```bash
git add src/lib/sala/ui src/routes/chutometro/+page.svelte CLAUDE.md
git commit -m "refactor(sala): telas comuns de sala em componentes"
```

---

### Task 3: Núcleo do Impostor e módulo: rodada sem ninguém de fora

**Files:**
- Modify: `src/lib/games/impostor/deal.ts`, `src/lib/games/impostor/logic.ts`, `src/lib/games/impostor/types.ts`,
  `package.json` (`sala:test`), `src/lib/sala/protocol.ts`, `server/modules.ts`, `tests/sala/protocol.test.ts`
- Create: `src/lib/games/impostor/module.ts`, `tests/impostor/deal.test.ts`, `tests/impostor/module.test.ts`

**Interfaces:**
- Consumes: `dealRound`, `orientPair`, `sameWord`, `MAX_WORD_LENGTH`, `MIN_RECEIVERS` (`deal.ts`);
  `randomInt`, `Rng`; `GameModule`, `Viewer` (`#lib/sala/module.ts`).
- Produces:
  ```ts
  // deal.ts
  export function pairKey(a: string, b: string): string;               // movido de logic.ts, mesmo corpo
  export function cleanCustomPair(real: string, fake: string): OrientedPair | null; // trim; vazio, > MAX_WORD_LENGTH ou sameWord → null
  export function drawPair(pairs: readonly ImpostorPair[], used: readonly string[], rng: Rng): { pair: ImpostorPair; used: string[] };
  // types.ts
  export type ImpostorSalaPhase = 'choosing' | 'talking' | 'voting' | 'reveal' | 'cancelled';
  export interface ImpostorSalaPlayer { id: string; name: string; left: boolean }
  export interface ImpostorSalaState {
  	phase: ImpostorSalaPhase; round: number; turn: number; players: ImpostorSalaPlayer[];
  	outId: string | null; pair: OrientedPair | null; impostorId: string | null; starterId: string | null;
  	votes: Record<string, string>; used: string[];
  }
  export interface ImpostorSalaSettings { outId: string | null }
  export interface ImpostorSalaCarry { round: number; turn: number; used: string[] }
  export type ImpostorSalaAction =
  	| { type: 'draw'; turn: number }
  	| { type: 'deal'; turn: number; custom: OrientedPair | null; impostor: string | null }
  	| { type: 'cancel'; turn: number }
  	| { type: 'open-vote'; turn: number }
  	| { type: 'vote'; turn: number; target: string }
  	| { type: 'reveal'; turn: number };
  export type ImpostorSalaRole = 'out' | 'player' | 'watching';
  export interface ImpostorSalaView {
  	phase: ImpostorSalaPhase; round: number; turn: number;
  	players: (ImpostorSalaPlayer & { out: boolean; voted: boolean })[];
  	role: ImpostorSalaRole; starterId: string | null; myWord: string | null; myVote: string | null;
  	pair: OrientedPair | null; impostorId: string | null; votes: Record<string, string> | null;
  }
  // module.ts
  export type ImpostorModule = GameModule<ImpostorSalaState, ImpostorSalaAction, ImpostorSalaView, ImpostorSalaCarry, ImpostorSalaSettings>;
  export function createImpostorModule(data: ImpostorData): ImpostorModule; // id 'impostor', minPlayers 3, maxPlayers 12
  ```

O `GameModule` exige `id: RoomGameId` e `MODULES` é um `Record<RoomGameId, …>`: por isso esta tarefa já
adiciona `'impostor'` em `ROOM_GAME_IDS` (`src/lib/sala/protocol.ts`) e registra o módulo em
`server/modules.ts` (`impostor: createImpostorModule(impostorData)`, de `#lib/games/impostor/logic.ts`), com
`assert.equal(isRoomGameId('impostor'), true)` em `tests/sala/protocol.test.ts`. Nada vai ao ar até o push.

- [ ] **Step 1: Testes do núcleo (`tests/impostor/deal.test.ts`)**

```ts
test('pairKey ignora ordem, maiúsculas e espaços', () => {
	assert.equal(pairKey('Messi', 'CR7'), pairKey(' cr7', 'MESSI'));
});
test('cleanCustomPair', () => {
	assert.deepEqual(cleanCustomPair(' Messi ', 'CR7'), { real: 'Messi', fake: 'CR7' });
	assert.equal(cleanCustomPair('', 'CR7'), null);
	assert.equal(cleanCustomPair('messi', 'MESSI '), null);
	assert.equal(cleanCustomPair('a'.repeat(33), 'b'), null);
	assert.deepEqual(cleanCustomPair('a'.repeat(32), 'b'), { real: 'a'.repeat(32), fake: 'b' });
});
test('drawPair tira um par ainda não usado e zera quando acaba', () => {
	const pairs = [{ a: 'Alfa', b: 'Beta', category: 'x' }, { a: 'Gama', b: 'Delta', category: 'x' }];
	const first = drawPair(pairs, [pairKey('Alfa', 'Beta')], createSeededRng(1));
	assert.equal(first.pair.a, 'Gama');
	assert.equal(first.used.length, 2);
	const again = drawPair(pairs, first.used, createSeededRng(1));
	assert.equal(again.used.length, 1);
});
```

- [ ] **Step 2: Testes do módulo (`tests/impostor/module.test.ts`)**

Fixture e helpers no estilo de `tests/chutometro/module.test.ts`:

```ts
const data: ImpostorData = { pairs: [
	{ a: 'Alfa', b: 'Beta', category: 'x' }, { a: 'Gama', b: 'Delta', category: 'x' }, { a: 'Sigma', b: 'Zeta', category: 'x' }
] };
const mod = createImpostorModule(data);
const ctx = () => ({ rng: createSeededRng(7), now: 0 });
function start(ids: string[], outId: string | null = null, carry?: ImpostorSalaCarry): ImpostorSalaState; // name = id.toUpperCase()
type Move = DistributiveOmit<ImpostorSalaAction, 'turn'>; // act(s, by, move) e refused(s, by, move) usam s.turn
const withImpostor = (s: ImpostorSalaState, id: string) => ({ ...s, impostorId: id }); // estado é JSON: o teste pode fixar
```

Testes:

- `start sem ninguém de fora: conversa, rodada 1, impostor e quem começa entre os jogadores`:
  `phase === 'talking'`, `round === 1`, `outId === null`, `impostorId` e `starterId` em `['a','b','c']`,
  `pair.real !== pair.fake` e as duas do mesmo par do fixture, `used.length === 1`, `votes` `{}`.
- `view: impostor e outro jogador recebem as mesmas chaves e só a palavra muda`: com `vi = view(s, impostor)`
  e `vo = view(s, outro)`: chaves iguais; `deepEqual({ ...vi, myWord: null }, { ...vo, myWord: null })`;
  `vi.myWord === s.pair.fake`; `vo.myWord === s.pair.real`; os dois com `role === 'player'`.
- `view: antes da revelação ninguém recebe par, impostor nem votos`: para cada jogador `pair`, `impostorId` e
  `votes` são `null`; `JSON.stringify(vo)` não contém `s.pair.fake`.
- `view: quem não está na rodada só acompanha`: `view(s, guest('z'))` com `role === 'watching'`,
  `myWord === null`, `pair === null`.
- `carry: rodada e turn sobem e par não repete até o baralho acabar`: 3 rodadas encadeadas com
  `start(ids, null, mod.carry(anterior))` dão 3 pares diferentes (por `pairKey`) e `round` 1, 2, 3; a 4ª tem
  `round === 4` e `used.length === 1`; `turn` sempre maior que o da rodada anterior.
- `parseSettings`: `undefined` → `{ outId: null }`; `{ outId: 'a' }` e `{ outId: null }` passam;
  `{ outId: 3 }`, `{ outId: 'a', x: 1 }` e `'x'` → `null`.
- `parseAction recusa lixo`: `null` para `{}`, `{ type: 'vote', turn: 1 }`, `{ type: 'vote', target: 'a', turn: '1' }`,
  `{ type: 'deal', turn: 1, custom: { real: 'a' }, impostor: null }`, `{ type: 'nada', turn: 1 }`; passa
  `{ type: 'deal', turn: 1, custom: null, impostor: null }` e `{ type: 'vote', turn: 2, target: 'b' }`.
- `parseCarry devolve sempre null`: `mod.parseCarry({ round: 1, turn: 1, used: [] }) === null`.

- [ ] **Step 3: Rodar e ver falhar**

Run: `node --test tests/impostor/*.test.ts`
Expected: FAIL (exports inexistentes).

- [ ] **Step 4: Implementar**

`deal.ts`: `pairKey` movido de `logic.ts` (que passa a importá-lo), `cleanCustomPair`, `drawPair` (sorteia com
`randomInt` entre os pares cuja chave não está em `used`; sem nenhum, zera `used`). `types.ts`: tipos acima.
`module.ts`: `start` = `round = (carry?.round ?? 0) + 1`, `turn = (carry?.turn ?? 0) + 1`, `drawPair` +
`orientPair` + `dealRound({ players: ids })` (ids no lugar de nomes), fase `talking` (quem fica de fora vem na
Task 5: por ora ignora `settings.outId`). `view` conforme a interface: `role` nunca distingue o impostor;
`myWord` só para `player` com `impostorId` definido; `pair`/`impostorId` só para `out` ou em `reveal`; `votes`
só em `reveal`. `carry` = `{ round, turn, used }`. `act` recusa tudo por enquanto (`{ ok: false, reason }`),
`leave`/`finish` devolvem o estado, `isOver` = `reveal` ou `cancelled`. `parseAction` completo já aqui.
`package.json`: `"sala:test": "node --test tests/sala/*.test.ts tests/chutometro/*.test.ts tests/impostor/*.test.ts"`.
`protocol.ts`, `server/modules.ts` e `tests/sala/protocol.test.ts` como descrito acima.

- [ ] **Step 5: Rodar e ver passar**

Run: `npm run sala:test && npm run check && npm run previews:test && npm run server:check`
Expected: PASS; check sem erros (o modo local continua usando `deal.ts`).

- [ ] **Step 6: Commit**

```bash
git add src/lib/games/impostor src/lib/sala/protocol.ts server/modules.ts tests/impostor tests/sala/protocol.test.ts package.json
git commit -m "feat(impostor): módulo de sala com a rodada sem ninguém de fora"
```

---

### Task 4: Votação, saída e resumo dos votos

**Files:**
- Modify: `src/lib/games/impostor/module.ts`
- Create: `src/lib/games/impostor/votes.ts`, `tests/impostor/votes.test.ts`
- Test: `tests/impostor/module.test.ts`

**Interfaces:**
- Consumes: tipos e `createImpostorModule` (Task 3).
- Produces:
  ```ts
  // votes.ts
  export interface VoteCard { id: string; name: string; left: boolean; impostor: boolean; voters: string[] } // voters = nomes, na ordem de entrada
  export function summarizeVotes(
  	players: readonly (ImpostorSalaPlayer & { out: boolean })[],
  	votes: Readonly<Record<string, string>>,
  	impostorId: string | null
  ): { cards: VoteCard[]; missing: string[] }; // missing = nomes de quem recebe palavra, não saiu e não votou
  ```
  Ações `open-vote` (anfitrião, `talking` → `voting`), `vote` (quem recebe palavra e não saiu; alvo idem,
  pode ser si mesmo; troca permitida; todos votaram → `reveal`), `reveal` (anfitrião, `voting`). `open-vote` e
  `reveal` sobem `turn`; `vote` não.

- [ ] **Step 1: Testes (`module.test.ts`)**

- `open-vote: só o anfitrião, só na conversa`: convidado recusado; anfitrião → `phase === 'voting'`,
  `turn === s.turn + 1`; de novo em `voting` recusado.
- `vote: pode votar em si mesmo e trocar o voto`: `a` vota `a` → `votes` `{ a: 'a' }`; `a` vota `b` →
  `{ a: 'b' }`; continua `voting`.
- `vote: revela sozinho quando todos votam`: 3 jogadores votam → `phase === 'reveal'` e `mod.isOver(s)`.
- `vote: só quem está na rodada, em quem está na rodada, na votação`: alvo `'z'` recusado; votante `'z'`
  recusado; `vote` em `talking` recusado.
- `reveal: só o anfitrião, na votação`: convidado recusado; anfitrião com voto faltando → `reveal`.
- `turn velho é recusado`: `mod.act(s, host('a'), { type: 'open-vote', turn: s.turn - 1 }, ctx()).ok === false`.
- `view: voto próprio, quem já votou e nada mais`: depois de `a` votar `b`: `view(a).myVote === 'b'`,
  `view(c).myVote === null`, `view(c).players.find(a).voted === true`, `view(c).votes === null`.
- `view na revelação mostra par, impostor e votos`: `deepEqual(view(b).pair, s.pair)`,
  `view(b).impostorId === s.impostorId`, `deepEqual(view(b).votes, s.votes)`.
- `leave: apaga o voto de quem saiu e revela se o resto já votou`: 4 jogadores, impostor fixado `'a'`,
  `voting`; `d` vota e sai → sem chave `d` em `votes`, `players` com `d.left`; `a`, `b`, `c` votam (ainda
  `voting` até o último) e, noutro cenário, `a`, `b`, `c` votam antes e `d` (sem voto) sai → `reveal`.
- `leave: impostor saindo revela na hora`: `talking`, impostor `'a'` sai → `reveal`.
- `leave: sobrando menos de 3 com palavra revela`: 3 jogadores, impostor `'a'`, `b` sai em `talking` → `reveal`.
- `finish: conversa e votação viram revelação`.

- [ ] **Step 2: Testes (`votes.test.ts`)**

- `summarizeVotes: mais votado primeiro, empate na ordem de entrada, impostor sempre aparece`: jogadores
  `a..e` (nomes `A..E`), `votes { a: 'b', b: 'c', c: 'b', d: 'c' }`, impostor `'e'` →
  `cards.map(c => [c.id, c.voters])` = `[['b', ['A','C']], ['c', ['B','D']], ['e', []]]`, `cards[2].impostor`,
  `missing` = `['E']`.
- `summarizeVotes: quem está de fora não entra em "não votou"; quem saiu vem marcado`: `e` com `out: true` →
  `missing` vazio; card de quem tem `left: true` com `left === true`.

- [ ] **Step 3: Rodar e ver falhar**

Run: `node --test tests/impostor/*.test.ts`
Expected: FAIL nos testes novos.

- [ ] **Step 4: Implementar** `act` (`open-vote`, `vote`, `reveal`), `leave` e `finish` conforme a seção 4 do
spec (casos de `choosing` ficam para a Task 5), e `summarizeVotes`.

- [ ] **Step 5: Rodar e ver passar**

Run: `npm run sala:test && npm run check`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/lib/games/impostor tests/impostor
git commit -m "feat(impostor): votação, saída e resumo dos votos no módulo"
```

---

### Task 5: Alguém fica de fora (módulo)

**Files:**
- Modify: `src/lib/games/impostor/module.ts`
- Test: `tests/impostor/module.test.ts`

**Interfaces:**
- Consumes: Tasks 3 e 4.
- Produces: `start` com `settings.outId` válido (entre os jogadores e com ≥ 4 jogadores) → `choosing` com par
  sorteado e consumido; ações `draw` (só quem está de fora), `deal` (só quem está de fora; `custom` passa por
  `cleanCustomPair` e não mexe em `used`; `impostor` entre quem recebe palavra ou `null` = sortear; menos de 3
  recebendo palavra → recusa), `cancel` (quem está de fora ou anfitrião → `cancelled`); `draw`, `deal` e
  `cancel` sobem `turn`. `leave`/`finish` em `choosing` → `cancelled`. `carry` de rodada cancelada usa
  `round - 1`.

- [ ] **Step 1: Testes**

- `start com alguém de fora: escolhendo, par só pra essa pessoa`: `start(['a','b','c','d'], 'd')` →
  `phase === 'choosing'`, `pair !== null`, `impostorId === null`; `view(d).role === 'out'`,
  `deepEqual(view(d).pair, s.pair)`; `view(a).pair === null`, `view(a).myWord === null`.
- `start ignora quem fica de fora com menos de 4 ou fora da sala`: `start(['a','b','c'], 'c')` →
  `phase === 'talking'`, `outId === null`; `start(['a','b','c','d'], 'z').outId === null`.
- `draw: só quem está de fora; troca o par e consome o anterior`: `a` recusado; `d` → `pairKey` diferente,
  `used.length === 2`, `turn === s.turn + 1`.
- `draw com turn velho é recusado (toque duplo)`: segundo `draw` com o `turn` de antes → `ok === false`.
- `deal com par sorteado e impostor escolhido`: `d` manda `{ custom: null, impostor: 'b' }` → `talking`,
  `impostorId === 'b'`, `view(b).myWord === pair.fake`, `view(a).myWord === pair.real`,
  `view(d).myWord === null`, `view(d).impostorId === 'b'`, `starterId` em `['a','b','c']`.
- `deal com par escrito: validado e sem mexer no baralho`: `custom { real: ' Messi ', fake: 'CR7' }` →
  `pair` `{ real: 'Messi', fake: 'CR7' }`, `used` igual ao de antes; `custom { real: 'x', fake: 'X' }`
  recusado; `impostor: 'd'` recusado; `impostor: null` → impostor em `['a','b','c']`.
- `quem está de fora não vota nem é votado`: depois de `deal` e `open-vote`: `d` votando recusado; `a` votando
  em `d` recusado; `a`, `b`, `c` votam → `reveal`.
- `anfitrião de fora continua mandando na rodada`: `start(['a','b','c','d'], 'a')`, `a` faz `deal`; `a` (host)
  manda `open-vote` → `voting`; `view(a).votes === null` durante a votação.
- `cancel: quem está de fora ou anfitrião; rodada cancelada não conta`: `b` (convidado) recusado; `d` →
  `cancelled`, `mod.isOver(s)`, `mod.carry(s).round === s.round - 1`; anfitrião também cancela.
- `leave em escolhendo: quem está de fora saindo cancela; sobrando menos de 3 cancela`: `leave(s, 'd')` →
  `cancelled`; noutro estado `leave(s, 'a')` (sobram `b`, `c`) → `cancelled`.
- `finish em escolhendo cancela`.

- [ ] **Step 2: Rodar e ver falhar**

Run: `node --test tests/impostor/module.test.ts`
Expected: FAIL nos testes novos.

- [ ] **Step 3: Implementar** `start` com `outId`, `draw`, `deal`, `cancel`, e os ramos de `choosing` em `leave`,
`finish` e `carry`.

- [ ] **Step 4: Rodar e ver passar**

Run: `npm run sala:test && npm run check`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/games/impostor/module.ts tests/impostor/module.test.ts
git commit -m "feat(impostor): alguém fica de fora no módulo de sala"
```

---

### Task 6: Modo de 1 celular em componente e peças compartilhadas

**Files:**
- Create: `src/lib/games/impostor/ImpostorLocal.svelte`, `WordPair.svelte`, `PickList.svelte`,
  `CustomPairForm.svelte`
- Modify: `src/routes/impostor/+page.svelte`, `src/lib/games/impostor/game.svelte.ts` (`submitCustom`)

**Interfaces:**
- Consumes: `cleanCustomPair` (Task 3), `ImpostorGame`.
- Produces:
  - `WordPair { pair: OrientedPair }`: o `<dl>` "Palavra da galera"/"Palavra do impostor" de hoje (snippet
    `wordPair` + CSS `.words`, `.word-row`, `.word`).
  - `PickList { items: { id: string; label: string }[]; selected?: string | null; onpick: (id: string) => void }`:
    `ul.pick-list` com os `button.pick` de hoje; `aria-pressed` só quando `selected !== undefined`.
  - `CustomPairForm { onsubmit: (pair: OrientedPair) => void }`: os dois campos, a dica "As duas palavras
    estão iguais." e "Continuar", com rascunhos internos (começam vazios a cada montagem) e `cleanCustomPair`.
  - `ImpostorLocal` (sem props): o conteúdo atual da página menos o `<svelte:head>`.

- [ ] **Step 1: Mover e extrair**

Mover `src/routes/impostor/+page.svelte` para `ImpostorLocal.svelte` trocando `wordPair` por `WordPair`, as
listas de `pick-out` e `pick-impostor` por `PickList` e o formulário de `custom` por `CustomPairForm`
(`onsubmit={(p) => game.submitCustom(p.real, p.fake)}`; `writeOwn` deixa de limpar rascunhos). A página fica
com `<svelte:head>` e `<ImpostorLocal />`. `ImpostorGame.submitCustom` passa a usar `cleanCustomPair`.

- [ ] **Step 2: Verificar**

Run: `npm run check && npm run build && npm run previews:test`
Expected: tudo passando; existe `build/impostor/index.html`.
No navegador: rodada padrão com 3, rodada com alguém de fora (Outro par, Escrever o meu com palavras iguais
mostrando a dica, impostor escolhido), revelar com confirmação, próxima rodada. Visual idêntico ao da `main`.

- [ ] **Step 3: Commit**

```bash
git add src/lib/games/impostor src/routes/impostor/+page.svelte
git commit -m "refactor(impostor): modo de 1 celular em componente, peças compartilhadas"
```

---

### Task 7: Impostor na sala (rodada sem ninguém de fora)

**Files:**
- Modify: `src/lib/utils/format.ts`,
  `src/routes/chutometro/+page.svelte`, `src/lib/games/chutometro/Regua.svelte`,
  `src/routes/impostor/+page.svelte`, `CLAUDE.md`
- Create: `src/lib/games/impostor/ImpostorSala.svelte`

**Interfaces:**
- Consumes: `SalaSession` + `ui/` (Tasks 1–2), `ImpostorSalaView`/`ImpostorSalaAction` e o módulo já
  registrado no servidor (Task 3),
  `summarizeVotes` (Task 4), `WordPair`/`PickList` (Task 6).
- Produces:
  - `export function joinNames(names: readonly string[]): string` em `format.ts` ("A", "A e B", "A, B e C"),
    substituindo as cópias do Chutômetro e da `Regua`.
  - `ImpostorSala { onlocal: () => void }`.
  - Página: `let mode = $state<'sala' | 'local'>('sala')`; `<ImpostorSala onlocal={() => (mode = 'local')} />`
    ou `<ImpostorLocal />`.

- [ ] **Step 1: `joinNames` em `format.ts`**, Chutômetro e `Regua` importando de lá.

- [ ] **Step 2: `ImpostorSala.svelte`**

`const session = new SalaSession<ImpostorSalaView>({ gameId: 'impostor', route: resolve('impostor/'), minPlayers: info.minPlayers })`,
`onMount(() => session.mount())`. Ações: `act(move)` = `session.send({ ...move, turn: view.turn })`.
Tela: `session.screen`, com `jogo` → `conversa` (`talking`) | `votacao` (`voting`) e `fim` → `revelacao`
(`reveal`) | `cancelada` (`cancelled`); `screenKey` = tela + `view.turn`. Todas as telas com
`{@attach settleTaps}`. Copy fixada pelo spec:

- Cabeçalho: chip "Reconectando…" ou "Rodada {view.round}"; `confirmLeave` com a sala em `playing` e
  `view.role !== 'watching'`; `leaveMessage="Sair da sala? Você sai da rodada também."`; `onleave={() => session.leave()}`.
- Início: `SalaEntrada` com `intro` = card amarelo "Todo mundo recebe a mesma palavra. Menos um, que nem sabe
  disso." e `extra` = `<Button block variant="white" onclick={onlocal}>Jogar num celular só</Button>`.
- Espera (`SalaEspera` com `actions`) e fim, anfitrião: "Começar" / "Próxima rodada" (rosa) →
  `session.start({ outId: null })`, desabilitado com menos de 3 na sala; "Alguém fica de fora" (branco) já
  aparece, desabilitado com menos de 4 e a dica "Precisa de 4 pessoas pra alguém ficar de fora." (a ação vem na
  Task 8). Não anfitrião no fim: "Esperando {hostName} começar a próxima." + `SalaMembros`.
- Aguardando: `SalaAguardando text="Rodada em andamento. Você entra na próxima."`.
- Conversa (`role === 'player'`): card branco "Sua palavra" + `view.myWord` em `--text-display`
  (`overflow-wrap: anywhere`) + "**{starter}** começa perguntando."; chip "{nome} tá de fora nessa" se houver.
  Anfitrião: "Hora de votar" (rosa) → `act({ type: 'open-vote' })`.
- Votação, quem recebe palavra: sem voto (ou trocando) → "Quem é o impostor?" + `PickList` de quem recebe
  palavra e não saiu (rótulo do próprio com " (você)"), seleção local; com seleção, "Votar em {nome}" (rosa).
  Com voto → "Você votou em {nome}." + "Trocar voto" (branco). Seleção e "trocando" zeram quando `view.turn`
  muda. Todos: "Já votaram ({n}/{total})" com ✓/… por pessoa (marcação da lista "Já chutaram"). Anfitrião, com
  gente faltando: "Revelar agora" (amarelo) com
  `` confirm(`Revelar agora? ${joinNames(missing)} ainda não ${missing.length === 1 ? 'votou' : 'votaram'}.`) ``.
- Revelação: card amarelo "O impostor era" + nome em `--text-display` + `WordPair`; se o impostor saiu, "{nome}
  saiu." abaixo do nome; sem nenhum voto na rodada, nada de cards de votos; com votos, um `Card as="li"`
  branco por `summarizeVotes(...).cards`: nome, `<Chip color="yellow">impostor</Chip>`
  no do impostor, `<Chip>saiu</Chip>` em quem saiu, "{n} voto(s)" e um `Chip` por votante; "Não votou: {joinNames(missing)}"
  quando houver.
- Cancelada: card "Rodada cancelada." + as ações do fim.

- [ ] **Step 3: Página com os dois modos** e `CLAUDE.md` (Estrutura: `impostor/module.ts`, `votes.ts`,
`ImpostorLocal.svelte`, `ImpostorSala.svelte`, `WordPair`/`PickList`/`CustomPairForm`, `tests/impostor/`; uma
linha em "Como adicionar um jogo de sala": jogo com os dois modos segue o Impostor, um componente por modo e o
núcleo puro compartilhado).

- [ ] **Step 4: Verificar**

Run: `npm run check && npm run build && npm run sala:test && npm run previews:test && npm run server:check`
Expected: tudo passando.
Com `npm run server:dev` e `npm run dev`, 3 perfis/navegadores diferentes: criar, entrar por link, começar;
a tela de quem é impostor é igual à dos outros (comparar lado a lado); "Hora de votar"; votar em si mesmo;
trocar voto; revelação automática com os cards e chips certos; "Revelar agora" com alguém faltando;
recarregar a página no meio da votação volta para "Você votou em X"; toque duplo rápido em "Votar em X" e
"Próxima rodada" não dá erro nem pula tela; fechar um perfil (offline) antes de começar e ver que a revelação
espera e "Revelar agora" resolve; um 4º perfil entrando no meio vê "Rodada em andamento…" e joga a próxima;
"Jogar num celular só" abre o modo de hoje.

- [ ] **Step 5: Commit**

```bash
git add src CLAUDE.md
git commit -m "feat(impostor): modo sala com votação no app"
```

---

### Task 8: Alguém fica de fora na sala

**Files:**
- Modify: `src/lib/games/impostor/ImpostorSala.svelte`

**Interfaces:**
- Consumes: ações `draw`/`deal`/`cancel` (Task 5), `WordPair`/`PickList`/`CustomPairForm` (Task 6),
  `session.start(settings)` (Task 1).
- Produces: telas locais `quem-fica-de-fora` (anfitrião) e, em `choosing`, passos locais de quem está de fora
  (`'par' | 'escrever' | 'impostor'`, zerados quando `view.turn` muda).

- [ ] **Step 1: Implementar**

- Espera/fim, anfitrião: "Alguém fica de fora" (≥ 4 na sala) abre "Quem fica de fora?" + "Essa pessoa vê as
  palavras e não joga a rodada." + `PickList` dos membros + "Cancelar". Tocar num nome →
  `session.start({ outId: id })`.
- `choosing`, quem está de fora: "Esse par serve?" / "Só você tá vendo. Se for ruim, troque." + `WordPair` +
  "Usar esse par" (rosa, vai para `impostor`), "Outro par" (`act({ type: 'draw' })`), "Escrever o meu" (vai para
  `escrever`: "Escreva o par" / "Parecidas, mas não iguais. Tipo Messi e CR7." + `CustomPairForm`, que guarda o
  par e vai para `impostor`), "Cancelar" (`act({ type: 'cancel' })`). Passo `impostor`: "Quem vai ser o
  impostor?" / "Sorteie ou escolha alguém." + "Sortear" (`deal` com `impostor: null`) + `PickList` de quem
  recebe palavra com seleção + "Começar com {nome} de impostor" (`deal` com o id). Cancelar em todos os passos.
- `choosing`, os outros: card "{nome} tá escolhendo o par."; anfitrião: "Cancelar rodada" (branco) com
  `confirm('Cancelar a rodada?')` → `act({ type: 'cancel' })`.
- Conversa/votação, quem está de fora: card "Você tá de fora." + `WordPair` + "Impostor: {nome}" + "{starter}
  começa perguntando."; vê "Já votaram", não vê votos; se for anfitrião, mantém "Hora de votar"/"Revelar
  agora".
- Revelação: "{nome} ficou de fora e escolheu o par." quando houve alguém de fora.

- [ ] **Step 2: Verificar**

Run: `npm run check && npm run build && npm run sala:test`
Expected: tudo passando.
Com 4 perfis: anfitrião escolhe alguém de fora; só esse celular vê o par; "Outro par" com toque duplo troca
uma vez só; par escrito com palavras iguais mostra a dica; impostor escolhido recebe a falsa; quem está de
fora não aparece na votação; os outros veem "{nome} tá escolhendo o par."; cancelar volta para o fim com
"Rodada cancelada." e o número da rodada não sobe; "Próxima rodada" depois disso começa **sem** ninguém de
fora; repetir com o **anfitrião** de fora (ele mantém "Hora de votar"/"Revelar agora" e não vê votos).

- [ ] **Step 3: Commit**

```bash
git add src/lib/games/impostor/ImpostorSala.svelte
git commit -m "feat(impostor): alguém fica de fora na sala"
```
