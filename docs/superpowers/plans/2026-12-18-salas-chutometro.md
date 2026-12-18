# Salas no servidor + Chutômetro Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Servidor de salas em tempo real (Cloudflare Durable Objects) com sala genérica + módulo de jogo, e o jogo Chutômetro como primeiro módulo.

**Architecture:** Funções puras em `src/lib/sala/` (protocolo, regras da sala) e `src/lib/games/chutometro/` (regras e módulo) rodam no Node (testes), no Worker e, as que não tocam em dados, no site. O Durable Object `Sala` (PartyServer) é fino: guarda o estado, chama `reduceRoom`, persiste e manda a cada conexão o snapshot filtrado por `roomSnapshot`. O site usa `SalaClient` (runes + partysocket).

**Tech Stack:** SvelteKit 3 + Svelte 5 runes, TypeScript estrito, Cloudflare Workers + Durable Objects (SQLite), `partyserver`, `partysocket`, `wrangler`, `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-18-salas-chutometro-design.md`

## Global Constraints

- Regras do `CLAUDE.md`: runes só (`$props`, `$state`, `$derived`, `$effect`), sem stores, `onclick`, `Snippet`; imports `#lib/...` com extensão `.ts`/`.svelte`; links com `resolve`; tokens de `src/app.css` (sem cor hardcoded); alvos de toque ≥ `var(--tap-size)`; telas em `.stage` + `{#key}` + `screenIn`/`screenOut`; não sobrescrever `prerender`/`trailingSlash`.
- Copy em português informal, imperativo na forma de "você" ("Toque", "Confira"), nunca "tu". Textos fixados pelo spec: "Essa sala não existe. Confira o código.", "Sala cheia: no máximo 12 pessoas.", "Já tem alguém com esse nome na sala.", "O site atualizou. Recarregue a página.", "Sem conexão. Tentando de novo…", "Partida em andamento. Você entra na próxima.", "Revelar agora? Davi e Edu perdem 1 vida.", "Tirar o Beto da sala?", "Encerrar a partida agora? O placar fica como está.", "Já tem um Beto na sala, desconectado. É você?", "Seu lugar foi assumido em outro aparelho.", "Você saiu da sala.", "Esperando a Ana voltar", "Você tá fora. Assiste aí.".
- Código usado pelo servidor e pelos testes (`src/lib/sala/*.ts` exceto `client.svelte.ts`, `src/lib/games/chutometro/{types,rules,module}.ts`) **não importa** Svelte, `$app/*` nem JSON, e não usa sintaxe TS que o Node não remove (enum, namespace, parameter properties).
- Durable Object: nada de `setTimeout`/`setInterval` (impedem hibernação); só alarme. Hibernação ligada.
- Worker `rodada-salas`, binding/classe `Sala`, party `sala`, URL `wss://rodada-salas.lucascbernardoni.workers.dev/parties/sala/<CÓDIGO>`. Origem do site: `https://lucascbernardoni1.github.io`.
- Constantes: código de sala 4 letras de `ABCDEFGHJKLMNPQRSTUVWXYZ`; 2–12 pessoas; 3 vidas; nome ≤ `MAX_NAME_LENGTH` (20, de `#lib/players.svelte.ts` — reexportar o número sem importar o arquivo, que usa `$app/env`: ver Task 1); limpeza após 12 h sem atividade; `PROTOCOL_VERSION = 1`.
- Chaves de `localStorage`: `rodada:cliente` (id do celular), `rodada:nome` (nome), `rodada:se-passou:history` (histórico compartilhado, formato atual do Se passou).
- Dependências novas só estas, todas em `devDependencies` (o site é estático): `partyserver`, `partysocket`, `wrangler`, `@cloudflare/workers-types`.
- Commits no estilo do repositório (`feat(sala): …`, `feat(chutometro): …`), terminando com `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Antes de cada commit que toca `src/`: `npm run check`. Antes de dar uma task de site por concluída: `npm run build` também.

## Review Focus

- **Régua com faixa de largura zero** (todos chutaram igual à resposta): nenhum `NaN`/`Infinity` em posição; tudo no meio (50%). Teste em Task 3.
- **Chute digitado de jeitos variados** ("8.849", "13.29", " 116 ", "1,234", "1e5", vazio): ponto só como milhar válido, vírgula decimal com até 2 casas, resto recusado com dica. Teste em Task 3.
- **Anfitrião toca em "Sair"** (o spec não diz): o posto passa para o próximo membro na ordem de entrada; sem ninguém, a sala fica vazia até a limpeza. Isso não é "Assumir a sala" (que o usuário deixou de lado): é saída voluntária. Teste em Task 2.
- **Mesmo celular em duas abas** (mesmo `clientId`): só a conexão mais nova vale; a antiga recebe `replaced`; fechar a antiga não marca a pessoa como desconectada. Coberto em Task 5 (servidor) e no smoke.
- **Servidor reiniciado no meio da rodada** (deploy, hibernação): o estado volta do storage igual; formato de versão diferente zera a sala em vez de quebrar. Teste de `parseRoom`/`serializeRoom` em Task 2.

---

### Task 1: Código de sala, protocolo e contrato do módulo

**Files:**
- Create: `src/lib/sala/code.ts`, `src/lib/sala/protocol.ts`, `src/lib/sala/module.ts`
- Modify: `src/lib/players.svelte.ts` (passa a importar `MAX_NAME_LENGTH` de `protocol.ts` e reexportar), `package.json` (script `sala:test`)
- Test: `tests/sala/code.test.ts`, `tests/sala/protocol.test.ts`

**Interfaces:**
- Produces (`code.ts`): `ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ'`, `ROOM_CODE_LENGTH = 4`, `generateRoomCode(rng?: Rng): string`, `normalizeRoomCode(input: string): string | null`.
- Produces (`protocol.ts`):
  ```ts
  export const PROTOCOL_VERSION = 1;
  export const ROOM_PARTY = 'sala';
  export const MAX_MEMBERS = 12;
  export const MAX_NAME_LENGTH = 20;
  export type RoomGameId = 'chutometro';
  export type RoomStage = 'lobby' | 'playing' | 'ended';
  export type ClientMessage =
  	| { t: 'join'; name: string; reclaim: boolean }
  	| { t: 'leave' } | { t: 'start' } | { t: 'finish' }
  	| { t: 'remove'; memberId: string }
  	| { t: 'settings'; settings: unknown }
  	| { t: 'carry'; carry: unknown }
  	| { t: 'game'; action: unknown };
  export type RoomErrorCode =
  	| 'version' | 'not-found' | 'taken' | 'replaced' | 'removed'      // terminais: o cliente para de reconectar
  	| 'full' | 'name-taken' | 'name-offline' | 'not-enough' | 'invalid'; // não terminais
  export const TERMINAL_ERRORS: ReadonlySet<RoomErrorCode>;
  export interface MemberView { id: string; name: string; connected: boolean; waiting: boolean }
  export interface RoomSnapshot<View = unknown> {
  	code: string; gameId: RoomGameId; stage: RoomStage; hostId: string;
  	/** Id do lugar de quem recebe, ou null se ainda não entrou. */
  	me: string | null;
  	members: MemberView[]; settings: unknown; game: View | null;
  }
  export type ServerMessage = { t: 'state'; state: RoomSnapshot } | { t: 'error'; code: RoomErrorCode };
  export function parseClientMessage(raw: string): ClientMessage | null;
  export function isRoomGameId(value: unknown): value is RoomGameId;
  ```
- Produces (`module.ts`):
  ```ts
  export interface ModuleCtx { rng: Rng; now: number }
  export interface Viewer { id: string; isHost: boolean }
  export type ActResult<S> = { ok: true; state: S } | { ok: false; reason: string };
  export interface GameModule<State, Action, View, Carry, Settings> {
  	id: RoomGameId; minPlayers: number; maxPlayers: number;
  	defaultSettings(): Settings;
  	parseSettings(raw: unknown): Settings | null;
  	parseCarry(raw: unknown): Carry | null;
  	parseAction(raw: unknown): Action | null;
  	start(players: { id: string; name: string }[], settings: Settings, ctx: ModuleCtx & { carry: Carry | undefined }): State;
  	act(state: State, by: Viewer, action: Action, ctx: ModuleCtx): ActResult<State>;
  	leave(state: State, playerId: string): State;
  	finish(state: State): State;
  	view(state: State, viewer: Viewer): View;
  	isOver(state: State): boolean;
  	carry(state: State): Carry;
  }
  // eslint-free escape hatch para o registro: o servidor guarda estados como unknown.
  export type AnyGameModule = GameModule<any, any, any, any, any>;
  ```

- [ ] **Step 1: Write the failing tests**

```ts
// tests/sala/code.test.ts
test('generateRoomCode: 4 letras do alfabeto, sem I e O', () => {
	for (let seed = 0; seed < 50; seed++) assert.match(generateRoomCode(createSeededRng(seed)), /^[A-HJ-NP-Z]{4}$/);
});
test('normalizeRoomCode aceita minúsculas, espaços e hífens', () => {
	assert.equal(normalizeRoomCode(' kq-uw '), 'KQUW');
	assert.equal(normalizeRoomCode('KQU'), null);
	assert.equal(normalizeRoomCode('KQUWX'), null);
	assert.equal(normalizeRoomCode('KQUI'), null);
});

// tests/sala/protocol.test.ts
test('join: nome aparado; reclaim padrão false', () => {
	assert.deepEqual(parseClientMessage('{"t":"join","name":"  Ana  "}'), { t: 'join', name: 'Ana', reclaim: false });
	assert.deepEqual(parseClientMessage('{"t":"join","name":"Ana","reclaim":true}'), { t: 'join', name: 'Ana', reclaim: true });
});
test('join: nome vazio ou com mais de 20 caracteres é recusado', () => {
	assert.equal(parseClientMessage('{"t":"join","name":"   "}'), null);
	assert.equal(parseClientMessage(JSON.stringify({ t: 'join', name: 'a'.repeat(21) })), null);
});
test('mensagens sem campo extra', () => {
	for (const t of ['leave', 'start', 'finish']) assert.deepEqual(parseClientMessage(JSON.stringify({ t })), { t });
});
test('game/settings/carry repassam o conteúdo sem validar (é com o módulo)', () => {
	assert.deepEqual(parseClientMessage('{"t":"game","action":{"type":"guess","value":3}}'), { t: 'game', action: { type: 'guess', value: 3 } });
});
test('lixo vira null', () => {
	for (const raw of ['', 'oi', '[]', 'null', '{"t":"nada"}', '{"t":"remove"}', '{"t":"remove","memberId":3}', '{"t":"join"}'])
		assert.equal(parseClientMessage(raw), null);
});
test('isRoomGameId', () => {
	assert.equal(isRoomGameId('chutometro'), true);
	assert.equal(isRoomGameId('paleta'), false);
});
```

- [ ] **Step 2: Add the script and run to verify it fails**

`package.json` → `"sala:test": "node --test tests/sala/*.test.ts tests/chutometro/*.test.ts"` (o glob de `tests/chutometro` ainda não existe; se o Node reclamar do glob vazio, deixe só `tests/sala` até a Task 3).
Run: `npm run sala:test`
Expected: FAIL (módulos não existem).

- [ ] **Step 3: Implement `code.ts`, `protocol.ts`, `module.ts`**

`generateRoomCode` usa `randomInt` de `#lib/utils/random.ts`. `TERMINAL_ERRORS` = `version, not-found, taken, replaced, removed`. Em `src/lib/players.svelte.ts`, troque a constante local por `export { MAX_NAME_LENGTH } from '#lib/sala/protocol.ts';` (e importe para uso interno), para haver um só 20.

- [ ] **Step 4: Run tests and check**

Run: `npm run sala:test && npm run check`
Expected: PASS; `svelte-check` sem erros.

- [ ] **Step 5: Commit**

```bash
git add src/lib/sala tests/sala src/lib/players.svelte.ts package.json
git commit -m "feat(sala): código de sala, protocolo e contrato de módulo"
```

---

### Task 2: Regras puras da sala (`room.ts`)

**Files:**
- Create: `src/lib/sala/room.ts`
- Test: `tests/sala/fakeModule.ts` (módulo de mentira para os testes), `tests/sala/room.test.ts`

**Interfaces:**
- Consumes: Task 1 (`ClientMessage`, `RoomErrorCode`, `RoomSnapshot`, `MAX_MEMBERS`, `AnyGameModule`, `ModuleCtx`).
- Produces:
  ```ts
  export interface Member { id: string; clientId: string; name: string; connected: boolean; waiting: boolean }
  export interface RoomState {
  	v: 1; code: string; gameId: RoomGameId; stage: RoomStage; hostId: string;
  	members: Member[]; game: unknown | null; carry: unknown; settings: unknown; lastActivity: number;
  }
  export type RoomEvent =
  	| { type: 'connect'; clientId: string }
  	| { type: 'disconnect'; clientId: string }
  	| { type: 'message'; clientId: string; msg: ClientMessage };
  export interface RoomResult {
  	state: RoomState; error?: RoomErrorCode;
  	/** clientIds a desconectar com 'removed' (tirados pelo anfitrião). */ kicked: string[];
  	/** clientIds a desconectar com 'replaced' (alguém assumiu o lugar deles). */ replaced: string[];
  }
  export function createRoom(code: string, module: AnyGameModule, creatorClientId: string, now: number): RoomState;
  export function reduceRoom(state: RoomState, event: RoomEvent, module: AnyGameModule, ctx: ModuleCtx): RoomResult;
  export function roomSnapshot(state: RoomState, clientId: string, module: AnyGameModule): RoomSnapshot;
  export function serializeRoom(state: RoomState): string;
  export function parseRoom(raw: string | null): RoomState | null;
  ```

Regras que os testes fixam (do spec §4 e da conversa):
- O lugar (`Member.id`) nasce igual ao `clientId` de quem entrou e nunca muda; `clientId` muda quando alguém assume um lugar desconectado. `hostId` e o estado do jogo usam o `id` do lugar.
- `createRoom`: `stage: 'lobby'`, `hostId = creatorClientId`, `members: []`, `game: null`, `carry: undefined`, `settings: module.defaultSettings()`.
- `join`: se o `clientId` já é de um membro → só marca `connected` (na espera/placar, troca o nome se o novo não estiver em uso). Nome igual (ignorando maiúsculas) de membro conectado → `name-taken`; de membro desconectado → `name-offline`, ou com `reclaim: true` assume o lugar (`clientId` novo, `connected: true`, mantém `id`, vidas etc.) e o `clientId` antigo vai para `replaced`. Lotado (12) → `full`. Durante `playing` → entra com `waiting: true`.
- Mensagens que não sejam `join` vindas de quem não é membro → `invalid`, estado igual.
- `start` (anfitrião, `lobby`/`ended`): participam **todos** os membros (conectados ou não); `waiting` vira `false`; fora de `minPlayers..maxPlayers` → `not-enough`. `game = module.start(players, settings, { ...ctx, carry })`, `stage = 'playing'`.
- Ação de jogo: `by = { id, isHost: id === hostId }`; `ok: false` → `invalid`; se `module.isOver(game)` → `stage = 'ended'`, `carry = module.carry(game)`.
- `finish` (anfitrião, `playing`): `game = module.finish(game)`, `stage = 'ended'`, `carry = module.carry(game)`.
- `leave` / `remove` (anfitrião, alvo ≠ ele mesmo): o membro sai de `members`; durante `playing` antes chama `module.leave(game, id)` (e confere `isOver` como acima). `remove` põe o `clientId` do alvo em `kicked`. Se quem saiu era o anfitrião, `hostId` passa ao primeiro membro restante (ordem de entrada).
- `settings` (anfitrião, fora de `playing`) passa por `module.parseSettings`; `null` → `invalid`.
- `carry` (anfitrião, fora de `playing`, só se `state.carry === undefined`) passa por `module.parseCarry`.
- `connect`/`disconnect` alternam `connected` do membro com aquele `clientId` (sem membro: nada muda).
- Toda `message` atualiza `lastActivity = ctx.now`.
- `roomSnapshot`: `me` = `id` do membro com aquele `clientId` (ou `null`); `members` sem `clientId`; `game = state.game === null ? null : module.view(state.game, { id: me ?? '', isHost })` (para quem não é membro/jogador o módulo devolve a visão de espectador).
- `parseRoom`: `null`/JSON inválido/`v !== 1`/forma errada → `null`.

- [ ] **Step 1: Write `tests/sala/fakeModule.ts`**

Módulo `GameModule` mínimo com `id: 'chutometro'`, `minPlayers: 2`, `maxPlayers: 12`; estado `{ players: string[]; left: string[]; over: boolean; carryIn: unknown; settings: unknown }`; ação `{ type: 'end' }` (só anfitrião) que põe `over: true`; `parseSettings` aceita `{ n: number }`; `parseCarry` aceita qualquer objeto; `carry(s)` devolve `{ played: s.players.length }`; `view` devolve `{ players: s.players, viewer }`.

- [ ] **Step 2: Write the failing tests in `tests/sala/room.test.ts`**

Um helper `send(state, clientId, msg)` que chama `reduceRoom` com `{ rng: createSeededRng(1), now: 1000 }`. Testes (nome → asserções):

```ts
test('createRoom: espera, criador anfitrião, sem membros');            // stage 'lobby', hostId 'c1', members []
test('join: entra conectado e fora da espera');                        // members[0] = { id:'c1', clientId:'c1', name:'Ana', connected:true, waiting:false }
test('join: nome em uso por alguém conectado → name-taken');           // 'ana' contra 'Ana'
test('join: nome de alguém desconectado → name-offline; com reclaim assume o lugar'); // id 'c2' fica, clientId vira 'c9', connected true, replaced ['c2']
test('join: 13ª pessoa → full');
test('join com partida em andamento → waiting');
test('start: só anfitrião, mínimo 2, inclui desconectado e quem esperava'); // c2 desconectado entra; waiting vira false; c3 (não anfitrião) recebe 'invalid'
test('start com 1 pessoa → not-enough');
test('ação que termina a partida → ended e carry guardado; start seguinte recebe o carry'); // carry { played: 2 } chega em carryIn
test('finish: só anfitrião, só em playing');
test('leave na espera remove; anfitrião saindo passa o posto ao próximo da lista'); // hostId 'c1' → 'c2'
test('remove: só anfitrião, nunca ele mesmo; na partida chama module.leave; kicked traz o clientId'); // kicked ['c2'], game.left ['c2']
test('settings: só anfitrião fora da partida; forma inválida → invalid');
test('carry: anfitrião manda uma vez; segunda vez é ignorada');
test('mensagem de quem não é membro → invalid e estado igual');
test('connect/disconnect alternam connected');
test('roomSnapshot: me pelo clientId, sem clientId nos membros, view com isHost'); // após reclaim, snapshot('c9').me === 'c2'
test('parseRoom(serializeRoom(s)) devolve o mesmo estado; v diferente, lixo e null → null');
```

- [ ] **Step 3: Run to verify they fail**

Run: `npm run sala:test`
Expected: FAIL (`room.ts` não existe).

- [ ] **Step 4: Implement `src/lib/sala/room.ts`**

Funções puras, sem mutar a entrada (devolva objetos novos). Comparação de nome com `toLocaleLowerCase()` como em `players.svelte.ts`.

- [ ] **Step 5: Run tests**

Run: `npm run sala:test && npm run check`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/lib/sala/room.ts tests/sala
git commit -m "feat(sala): regras puras da sala"
```

---

### Task 3: Regras puras do Chutômetro (`rules.ts`) e formatação compartilhada

**Files:**
- Create: `src/lib/utils/format.ts`, `src/lib/games/chutometro/types.ts`, `src/lib/games/chutometro/rules.ts`
- Modify: `src/lib/games/se-passou/logic.ts` (usar `formatNumber` de `format.ts` em `formatAnswer`, sem mudar a saída)
- Test: `tests/chutometro/rules.test.ts`

**Interfaces:**
- Produces (`format.ts`): `formatNumber(value: number): string` — o mesmo `Intl.NumberFormat('pt-BR', { useGrouping: 'min2', maximumFractionDigits: 2 })` que hoje está em `se-passou/logic.ts`.
- Produces (`types.ts`):
  ```ts
  export interface ChutometroPlayer { id: string; name: string; lives: number; eliminatedRound: number | null; left: boolean }
  export type ChutometroPhase = 'guessing' | 'revealed' | 'end';
  export interface RoundEntry { id: string; name: string; guess: number | null; distance: number | null; lostLife: boolean }
  export interface RoundResult { answer: number; entries: RoundEntry[]; losers: string[] }
  export interface ChutometroState {
  	phase: ChutometroPhase; players: ChutometroPlayer[]; round: number; questionId: string;
  	guesses: Record<string, number>; result: RoundResult | null; history: SePassouHistory; restarted: boolean;
  }
  export type ChutometroAction = { type: 'guess'; value: number } | { type: 'reveal' } | { type: 'skip' } | { type: 'next' };
  export type ChutometroSettings = Record<string, never>;
  export interface ChutometroQuestionView { text: string; unit?: string; asOf?: string; categoryName: string; categoryColor: SePassouCategoryColor }
  export interface ChutometroView {
  	phase: ChutometroPhase; round: number; question: ChutometroQuestionView; restarted: boolean;
  	players: (ChutometroPlayer & { sent: boolean })[];
  	/** true se quem vê está na partida (e não só esperando). */
  	isPlayer: boolean;
  	myGuess: number | null;
  	/** Só em 'revealed' e 'end'. */
  	result: RoundResult | null;
  	/** Só para o anfitrião: histórico a gravar no localStorage. */
  	history?: SePassouHistory;
  }
  ```
- Produces (`rules.ts`):
  ```ts
  export const STARTING_LIVES = 3;
  export function toCents(value: number): number;               // Math.round(value * 100)
  export function parseGuess(input: string): number | null;
  export function roundLosers(aliveIds: readonly string[], guesses: Readonly<Record<string, number>>, answer: number): string[];
  export function buildRoundResult(alive: readonly ChutometroPlayer[], guesses: Readonly<Record<string, number>>, answer: number): RoundResult;
  export function rulerPercent(values: readonly number[], answer: number): (value: number) => number;
  export function formatValue(value: number, unit?: string): string; // formatNumber + " unit"
  export function scoreEntries(players: readonly ChutometroPlayer[]): ScoreEntry[];
  ```

Regras:
- `parseGuess`: apara espaços; aceita `^-?\d+(,\d{1,2})?$` ou `^-?\d{1,3}(\.\d{3})+(,\d{1,2})?$` (pontos são milhar e saem); vírgula vira ponto decimal; resultado finito com `|x| < 1e12`; qualquer outra coisa → `null`.
- `roundLosers`: algoritmo do spec §6, em centésimos (`toCents`); quem não está em `guesses` tem distância infinita; se os perdedores são todos os vivos → `[]`.
- `buildRoundResult`: `entries` de todos os vivos (antes de perder vida), da menor para a maior distância, quem não chutou por último (`guess: null`, `distance: null`); `lostLife` = está em `losers`.
- `rulerPercent`: faixa = menor e maior entre `values` e `answer`; devolve função valor → 0–100; faixa de largura zero → sempre 50.
- `scoreEntries`: `score = eliminatedRound === null ? 1000 + lives : eliminatedRound`.

- [ ] **Step 1: Write the failing tests**

```ts
test('parseGuess: pt-BR', () => {
	const cases: [string, number | null][] = [
		['116', 116], [' 116 ', 116], ['8.849', 8849], ['1.234.567', 1234567], ['13,29', 13.29], ['12,5', 12.5], ['-5', -5],
		['13.29', null], ['1,234', null], ['1.2.3', null], ['', null], ['abc', null], ['1e5', null], ['12,', null]
	];
	for (const [input, expected] of cases) assert.equal(parseGuess(input), expected, input);
});
test('roundLosers: exemplo do usuário', () => {
	const g = { a: 100, b: 120, c: 116, d: 116, e: 112 };
	assert.deepEqual(roundLosers(['a', 'b', 'c', 'd', 'e'], g, 116), ['a']);
});
test('roundLosers: empate no mais longe tira vida dos empatados', () => {
	assert.deepEqual(roundLosers(['a', 'b', 'c'], { a: 10, b: 30, c: 20 }, 20).sort(), ['a', 'b']);
});
test('roundLosers: todos empatados (inclui 1x1) → ninguém', () => {
	assert.deepEqual(roundLosers(['a', 'b'], { a: 10, b: 30 }, 20), []);
	assert.deepEqual(roundLosers(['a', 'b', 'c'], { a: 5, b: 5, c: 5 }, 9), []);
});
test('roundLosers: quem não mandou conta como mais longe; ninguém mandou → ninguém perde', () => {
	assert.deepEqual(roundLosers(['a', 'b', 'c'], { a: 1, b: 1000 }, 500), ['c']);
	assert.deepEqual(roundLosers(['a', 'b'], {}, 500), []);
});
test('roundLosers: decimais comparados em centésimos', () => {
	assert.deepEqual(roundLosers(['a', 'b', 'c'], { a: 0.1 + 0.2, b: 0.3, c: 0 }, 0.3), ['c']);
});
test('buildRoundResult: ordem por distância, sem chute por último', () => {
	const alive = [p('a'), p('b'), p('c')];
	const r = buildRoundResult(alive, { a: 100, b: 118 }, 116);
	assert.deepEqual(r.entries.map((e) => [e.id, e.distance, e.lostLife]), [['b', 2, false], ['a', 16, false], ['c', null, true]]);
});
test('rulerPercent: resposta fora dos chutes alarga a faixa; largura zero → 50', () => {
	const pct = rulerPercent([100, 120], 140);
	assert.equal(pct(100), 0); assert.equal(pct(140), 100); assert.equal(pct(120), 50);
	assert.equal(rulerPercent([7, 7], 7)(7), 50);
});
test('formatValue', () => {
	assert.equal(formatValue(384400, 'km'), '384.400 km');
	assert.equal(formatValue(1888), '1888');
	assert.equal(formatValue(13.29, 'km'), '13,29 km');
});
test('scoreEntries: vivos por vidas na frente, depois por rodada de saída', () => {
	// vivo com 2 vidas > vivo com 1 > saiu na rodada 5 > saiu na rodada 2
});
```
(`p(id)` = jogador vivo com 3 vidas, criado no próprio teste.)

- [ ] **Step 2: Run to verify they fail**

Run: `npm run sala:test`
Expected: FAIL (`rules.ts` não existe).

- [ ] **Step 3: Implement `format.ts`, `types.ts`, `rules.ts`; trocar o formatador em `se-passou/logic.ts`**

- [ ] **Step 4: Run tests and check**

Run: `npm run sala:test && npm run check`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/utils/format.ts src/lib/games/chutometro src/lib/games/se-passou/logic.ts tests/chutometro
git commit -m "feat(chutometro): regras de quem perde, chute e régua"
```

---

### Task 4: Módulo do Chutômetro (`module.ts`)

**Files:**
- Create: `src/lib/games/chutometro/module.ts`
- Test: `tests/chutometro/module.test.ts`

**Interfaces:**
- Consumes: Task 1 (`GameModule`, `Viewer`, `ModuleCtx`), Task 3 (`rules.ts`, `types.ts`), `drawQuestion`/`emptyHistory`/`SePassouHistory` de `#lib/games/se-passou/draw.ts`, `SePassouData` de `#lib/games/se-passou/types.ts`.
- Produces: `createChutometroModule(data: SePassouData): GameModule<ChutometroState, ChutometroAction, ChutometroView, SePassouHistory, ChutometroSettings>`.

Regras (spec §6, com as decisões da conversa):
- `start`: todos com `STARTING_LIVES`, `round: 1`, `phase: 'guessing'`, pergunta de `drawQuestion(data.questions, carry ?? emptyHistory(), ctx.rng)`; guarda `history` e `restarted`.
- `guess`: só jogador vivo, só em `guessing`, só uma vez; valor finito, guardado como `toCents(value) / 100`. Quando todos os vivos chutaram → revela.
- Revelar (interno): `result = buildRoundResult(...)`; cada perdedor perde 1 vida; zerou → `eliminatedRound = round`; `phase: 'revealed'`. Não vai para `end` sozinho: a régua final aparece e o anfitrião toca "Ver quem ganhou".
- `reveal` (anfitrião, `guessing`): revela com quem chutou.
- `skip` (anfitrião, `guessing`): nova pergunta pelo histórico, `guesses: {}`, mesma rodada.
- `next` (anfitrião, `revealed`): ≤ 1 vivo → `phase: 'end'`; senão `round + 1`, nova pergunta, `guesses: {}`, `result: null`, `phase: 'guessing'`.
- `leave(id)`: jogador vira `left: true`, `lives: 0`, `eliminatedRound: round` (se ainda vivo). Depois: ≤ 1 vivo → `end`; senão, em `guessing` com todos os vivos já tendo chutado → revela.
- `finish`: `phase: 'end'` (não revela a rodada em andamento).
- `isOver`: `phase === 'end'`. `carry`: `state.history`.
- `view(state, viewer)`: `players` com `sent = id in guesses`; `myGuess` só do próprio `viewer.id`; `result` só fora de `guessing`; `history` só com `viewer.isHost`; `isPlayer` se `viewer.id` está em `players`. A pergunta vem de `data` (texto, unidade, `asOf`, categoria com nome e cor). **Em `guessing` a visão nunca tem a resposta nem chutes alheios.**
- `parseAction`: forma exata das quatro ações; `value` tem de ser `number` finito. `parseSettings` aceita só `{}` (e `undefined` → `{}`); `defaultSettings` → `{}`. `parseCarry`: objeto com `used: string[]` e `cycle: string[]`, mantendo só ids que existem em `data`.

- [ ] **Step 1: Write the failing tests**

Dados de teste próprios (2 categorias, 4 perguntas com respostas distintivas, ex. 4321) e `ctx = { rng: createSeededRng(7), now: 0 }`.

```ts
test('start: 3 vidas, rodada 1, guessing, pergunta registrada no histórico');
test('guess: só vivo, só uma vez, só em guessing'); // segundo guess do mesmo → ok:false
test('último vivo a chutar revela e tira vida do mais longe'); // 100,120,116,116,112 com resposta 116 → só 'a' perde
test('reveal: só anfitrião; quem não chutou perde');
test('view em guessing não vaza resposta nem chute alheio', () => {
	// b chuta 98765; resposta 4321
	const json = JSON.stringify(mod.view(state, { id: 'a', isHost: true }));
	assert.ok(!json.includes('98765')); assert.ok(!json.includes('4321'));
	assert.equal(mod.view(state, { id: 'b', isHost: false }).myGuess, 98765);
});
test('skip: nova pergunta, chutes zerados, mesma rodada');
test('next: revealed → guessing rodada 2; com 1 vivo → end');
test('vida zerada marca eliminatedRound; nunca elimina todos');
test('leave: elimina na hora; revela se os vivos restantes já chutaram; acaba com 1 vivo');
test('finish: vai para end sem revelar');
test('carry devolve o histórico; start com esse carry não repete pergunta');
test('view: history só para o anfitrião; espectador tem isPlayer false');
test('parseAction / parseCarry / parseSettings recusam formas erradas');
```

- [ ] **Step 2: Run to verify they fail**

Run: `npm run sala:test`
Expected: FAIL.

- [ ] **Step 3: Implement `createChutometroModule`**

- [ ] **Step 4: Run tests and check**

Run: `npm run sala:test && npm run check`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/games/chutometro/module.ts tests/chutometro/module.test.ts
git commit -m "feat(chutometro): módulo de jogo da sala"
```

---

### Task 5: Servidor (Worker + Durable Object `Sala`)

**Files:**
- Create: `server/index.ts`, `server/sala.ts`, `server/modules.ts`, `server/wrangler.jsonc`, `server/tsconfig.json`, `server/.dev.vars.example`, `scripts/sala/smoke.ts`
- Modify: `package.json` (deps e scripts), `.gitignore` (`server/.dev.vars`)

**Interfaces:**
- Consumes: Tasks 1–4 (`reduceRoom`, `roomSnapshot`, `createRoom`, `parseRoom`, `serializeRoom`, `parseClientMessage`, `PROTOCOL_VERSION`, `isRoomGameId`, `createChutometroModule`), `sePassouData` de `#lib/games/se-passou/logic.ts` (importado **só** em `server/modules.ts`).
- Produces: Worker `rodada-salas` respondendo em `/parties/sala/<CÓDIGO>`; query da conexão: `_pk` (id do partysocket = `clientId`), `v` (versão), `create` (opcional, `RoomGameId`). Mensagens JSON conforme `ClientMessage`/`ServerMessage`.

- [ ] **Step 1: Install dependencies**

Run: `npm install -D partyserver partysocket wrangler @cloudflare/workers-types`
Expected: instala (versões de referência em 2026-12-18: partyserver 0.5.10, partysocket 1.3.0, wrangler 4.176.0).

- [ ] **Step 2: Config files**

- `server/wrangler.jsonc`: `name: "rodada-salas"`, `main: "index.ts"`, `compatibility_date` recente, `durable_objects.bindings: [{ name: "Sala", class_name: "Sala" }]`, `migrations: [{ tag: "v1", new_sqlite_classes: ["Sala"] }]`, `vars: { ALLOWED_ORIGINS: "https://lucascbernardoni1.github.io" }`, `workers_dev: true`.
- `server/.dev.vars.example` com `ALLOWED_ORIGINS=*` (copiar para `server/.dev.vars`, ignorado pelo git).
- `server/tsconfig.json`: `strict`, `noUncheckedIndexedAccess`, `module: ESNext`, `moduleResolution: bundler`, `target: ES2022`, `allowImportingTsExtensions`, `resolveJsonModule`, `noEmit`, `types: ["@cloudflare/workers-types"]`, `include: ["./**/*.ts"]`.
- Scripts: `"server:dev": "wrangler dev -c server/wrangler.jsonc --ip 0.0.0.0"`, `"server:check": "tsc -p server/tsconfig.json"`, `"server:deploy": "wrangler deploy -c server/wrangler.jsonc"`, `"server:smoke": "node scripts/sala/smoke.ts"`.

- [ ] **Step 3: Implement `server/modules.ts`, `server/index.ts`, `server/sala.ts`**

- `modules.ts`: `export const MODULES: Record<RoomGameId, AnyGameModule> = { chutometro: createChutometroModule(sePassouData) };`
- `index.ts`: `export { Sala }`; `fetch` chama `routePartykitRequest(request, env, { onBeforeConnect })`; `onBeforeConnect` recusa com 403 se o header `Origin` existir e não estiver em `ALLOWED_ORIGINS` (lista separada por vírgula; `*` libera). Sem rota → 404.
- `sala.ts`: `class Sala extends Server<Env>`, `static options = { hibernate: true }`.
  - `onStart`: `this.room = parseRoom(await this.ctx.storage.get('room'))`.
  - `onConnect(conn, ctx)`: lê `v` e `create` da URL. `v !== PROTOCOL_VERSION` → manda `{t:'error',code:'version'}` e fecha. Sem sala: com `create` válido → `createRoom(this.name, MODULES[create], conn.id, Date.now())`; sem → `not-found` e fecha. Com sala e `create` → `taken` e fecha. Outras conexões com o mesmo `conn.id` → recebem `replaced` e são fechadas (marque-as para o `onClose` não gerar `disconnect`, ex.: `connection.setState({ replaced: true })`). Depois `reduceRoom` com `connect`, persiste e transmite.
  - `onMessage`: `parseClientMessage`; `null` → `invalid` só para quem mandou. Senão `reduceRoom`, persiste, manda `error` a quem mandou (se houver), fecha os `kicked` com `removed` e os `replaced` com `replaced` (marcando-os como substituídos), transmite.
  - `onClose`: se não sobrou outra conexão aberta com o mesmo id e a conexão não foi substituída → `disconnect`, persiste, transmite.
  - Transmitir = para cada conexão, `{ t: 'state', state: roomSnapshot(room, conn.id, module) }`.
  - Persistir = `storage.put('room', serializeRoom(room))` + `storage.setAlarm(room.lastActivity + 12 * 3600_000)`.
  - `onAlarm`: se `Date.now() - lastActivity >= 12 h` → `storage.deleteAll()`, `room = null`, fecha conexões; senão reagenda.
  - `ctx` do `reduceRoom`: `{ rng: Math.random, now: Date.now() }`.
- Se o bundler do wrangler não resolver `#lib/...` (veja no Step 5), adicione em `wrangler.jsonc` o `alias` para `../src/lib`.

- [ ] **Step 4: Write `scripts/sala/smoke.ts`**

Script Node (WebSocket global do Node 24), URL base no 1º argumento (padrão `ws://localhost:8787`). Fluxo: código aleatório; `c1` conecta com `create=chutometro` e manda `join` "Ana" e `carry` `{used:[],cycle:[]}`; `c2` conecta e manda `join` "Beto"; uma terceira conexão com `_pk` igual a `c2` faz a anterior receber `replaced`; `c1` manda `start`; os dois mandam `guess`; espera um `state` com `game.phase === 'revealed'` e `game.result.entries.length === 2`; conecta sem `create` num código inexistente e espera `not-found`; conecta com `v=0` e espera `version`. Sai com código 0 ou 1 e imprime cada etapa.

- [ ] **Step 5: Verify**

Run: `npm run server:check`
Expected: sem erros.

Run: `npx wrangler deploy -c server/wrangler.jsonc --dry-run --outdir /tmp/claude-1000/rodada-salas-dry`
Expected: bundle gerado sem erro de resolução de `#lib/...`.

Run (dois terminais): `cp server/.dev.vars.example server/.dev.vars && npm run server:dev` e `npm run server:smoke`
Expected: todas as etapas OK, saída 0.

- [ ] **Step 6: Commit**

```bash
git add server scripts/sala package.json package-lock.json .gitignore
git commit -m "feat(sala): servidor com Durable Object Sala"
```

---

### Task 6: Deploy pelo CI e deploy de teste da branch

**Files:**
- Modify: `.github/workflows/deploy.yml`

**Interfaces:**
- Consumes: Task 5 (`npm run sala:test`, `npm run server:check`, `server/wrangler.jsonc`).
- Produces: job `server` que publica o Worker; `build` recebe `SALA_HOST=rodada-salas.lucascbernardoni.workers.dev` (usado na Task 7).

- [ ] **Step 1: Edit `deploy.yml`**

- Novo job `server` (ubuntu, checkout, setup-node com `.nvmrc` e cache npm, `npm ci`, `npm run sala:test`, `npm run server:check`, `cloudflare/wrangler-action` na major atual do README, com `apiToken: ${{ secrets.CLOUDFLARE_API_TOKEN }}`, `accountId: ${{ secrets.CLOUDFLARE_ACCOUNT_ID }}`, `command: deploy -c server/wrangler.jsonc`).
- `build`: `needs: server` e `if: github.ref == 'refs/heads/main'` (disparo manual numa branch publica só o servidor). No passo `npm run build`, `env` ganha `SALA_HOST: rodada-salas.lucascbernardoni.workers.dev`.

- [ ] **Step 2: Deploy de teste (autorizado pelo usuário em 2026-12-18)**

Push da branch exige confirmação do usuário na hora. Depois:
Run: `gh workflow run deploy.yml --ref <branch>` e `gh run watch`
Expected: `server` verde; `build` e `deploy` pulados.

Run: `npm run server:smoke -- wss://rodada-salas.lucascbernardoni.workers.dev`
Expected: todas as etapas OK (o primeiro acesso ao subdomínio pode levar ~1 min).

- [ ] **Step 3: Commit**

```bash
git add .github/workflows/deploy.yml
git commit -m "ci: publica o servidor de salas antes do site"
```

---

### Task 7: Cliente da sala no site

**Files:**
- Create: `src/env.ts`, `src/lib/utils/storage.ts`, `src/lib/sala/identity.ts`, `src/lib/sala/client.svelte.ts`, `src/lib/utils/wakeLock.ts`
- Modify: `src/lib/games/se-passou/storage.ts` (passa a reexportar `readItem`/`writeItem`/`removeItem`/`KeyValueStorage`/`StorageGetter` de `#lib/utils/storage.ts`), `src/routes/paleta/+page.svelte` (usar `keepScreenOn`)
- Test: `tests/sala/identity.test.ts`

**Interfaces:**
- Consumes: Task 1 (`ClientMessage`, `ServerMessage`, `RoomSnapshot`, `RoomErrorCode`, `TERMINAL_ERRORS`, `PROTOCOL_VERSION`, `ROOM_PARTY`, `RoomGameId`).
- Produces:
  - `src/env.ts`: `export const variables = defineEnvVars({ SALA_HOST: { public: true, static: true, schema: (v) => v ?? '', description: 'host:porta do servidor de salas; vazio = <hostname da página>:8787' } });` (de `@sveltejs/kit/env`; lido com `import { SALA_HOST } from '$app/env/public'`).
  - `#lib/utils/storage.ts`: `readItem`, `writeItem`, `removeItem`, `KeyValueStorage`, `StorageGetter` (movidos sem mudança).
  - `#lib/sala/identity.ts`: `CLIENT_ID_KEY = 'rodada:cliente'`, `NAME_KEY = 'rodada:nome'`, `loadClientId(storage: StorageGetter, makeId?: () => string): string` (gera e salva se não houver; sem storage, gera um por chamada da página), `loadName(storage: StorageGetter): string`, `saveName(storage: StorageGetter, name: string): void`.
  - `#lib/utils/wakeLock.ts`: `keepScreenOn(): () => void` (o código do `$effect` do Paleta, retornando a limpeza).
  - `#lib/sala/client.svelte.ts`:
    ```ts
    export type SalaStatus = 'connecting' | 'open' | 'reconnecting' | 'closed';
    export interface SalaClientOptions { code: string; clientId: string; create?: RoomGameId; onopen?: () => void }
    export class SalaClient<View = unknown> {
    	status: SalaStatus;                // $state
    	snapshot: RoomSnapshot<View> | null; // $state.raw
    	/** Último erro recebido; terminais fecham a conexão. A página limpa com clearError(). */
    	error: RoomErrorCode | null;        // $state
    	me: MemberView | null;              // $derived
    	isHost: boolean;                    // $derived
    	game: View | null;                  // $derived
    	constructor(options: SalaClientOptions);
    	send(msg: ClientMessage): void;
    	clearError(): void;
    	close(): void;
    }
    export function salaHost(): string; // SALA_HOST ou `${location.hostname}:8787`
    ```
    Usa `new PartySocket({ host: salaHost(), party: ROOM_PARTY, room: code, id: clientId, protocol: location.protocol === 'https:' ? 'wss' : 'ws', query: { v: String(PROTOCOL_VERSION), ...(create ? { create } : {}) } })`. Erro terminal → `close()` e `status = 'closed'`. Reconexão: `status = 'reconnecting'` no `close` não terminal.

- [ ] **Step 1: Write the failing test `tests/sala/identity.test.ts`**

```ts
test('loadClientId gera uma vez e depois reaproveita');   // storage falso em Map; makeId chamado 1 vez em 2 loads
test('loadClientId sem storage não quebra');              // storage () => undefined → devolve makeId()
test('loadName/saveName com limite e aparado');          // saveName('  Ana  ') → loadName === 'Ana'; nome salvo com 25 chars volta com 20
```

- [ ] **Step 2: Run to verify it fails**

Run: `npm run sala:test`
Expected: FAIL.

- [ ] **Step 3: Implement `storage.ts` (mover), `identity.ts`, `wakeLock.ts`, `env.ts`, `client.svelte.ts`; trocar o efeito do Paleta por `keepScreenOn`**

- [ ] **Step 4: Verify**

Run: `npm run sala:test && npm run check && npm run build`
Expected: PASS; build ok. Abrir o Paleta com `npm run dev`: partida com código segue funcionando (tela acesa sem erro no console).

- [ ] **Step 5: Commit**

```bash
git add src/env.ts src/lib/utils src/lib/sala src/lib/games/se-passou/storage.ts src/routes/paleta/+page.svelte tests/sala/identity.test.ts
git commit -m "feat(sala): cliente da sala no site"
```

---

### Task 8: Página do Chutômetro e card na home

**Files:**
- Create: `src/routes/chutometro/+page.svelte`, `src/lib/games/chutometro/Regua.svelte`
- Modify: `src/lib/games/index.ts` (entrada do registro, spec §8), `src/lib/components/FinalScoreboard.svelte` (`onplayagain` opcional: sem ele, sem botão)

**Interfaces:**
- Consumes: Task 7 (`SalaClient`, `loadClientId`, `loadName`, `saveName`, `keepScreenOn`), Task 3 (`parseGuess`, `formatValue`, `rulerPercent`, `scoreEntries`), Task 1 (`generateRoomCode`, `normalizeRoomCode`), `HISTORY_KEY`/`serializeHistory` de `#lib/games/se-passou/storage.ts`, `readItem`/`writeItem` de `#lib/utils/storage.ts`.
- Produces: rota `chutometro/`; `Regua.svelte` com props `{ result: RoundResult; unit?: string }`.

Telas (chave do `{#key}`): `inicio` · `nome` · `conectando` · `espera` · `aguardando` (entrou com partida em andamento) · `rodada` · `revelacao` · `fim` · `erro`. Comportamento (spec §3 e §7):

- [ ] **Step 1: Registro e FinalScoreboard**

Entrada do spec §8 em `games` (`id: 'chutometro'`, `color: 'pink'`, `emoji: '🎯'`, `minPlayers: 2`, `maxPlayers: 12`, `route: 'chutometro/'`). `FinalScoreboard`: `onplayagain?: () => void`; sem ele não renderiza "Jogar de novo" (Quiz e Se passou seguem iguais).

- [ ] **Step 2: Entrar e sair**

- Início: "Criar sala" e "Entrar com código" (campo do código, `normalizeRoomCode`; inválido → "Esse código não tem 4 letras." ou similar).
- Nome: pré-preenchido com `loadName`; salva com `saveName` ao confirmar.
- Criar: `generateRoomCode()`, `SalaClient` com `create: 'chutometro'`; ao abrir, manda `carry` com o JSON de `readItem(localStorage, HISTORY_KEY)` (se houver e parsear) e `join`. Erro `taken` → novo código e novo cliente, sem avisar.
- Hash: ao criar ou entrar, `replaceState` para `chutometro/#CÓDIGO` (como o Paleta). No `onMount`, hash presente → conecta; se o snapshot não traz `me`, mostra a tela de nome; se traz, vai direto para a tela da fase.
- `name-offline` → `confirm('Já tem um <nome> na sala, desconectado. É você?')` → `join` com `reclaim: true`.
- Terminais (`not-found`, `version`, `replaced`, `removed`) → tela `erro` com a copy do spec e botão "Voltar pro início" (limpa o hash). Não terminais (`full`, `name-taken`, `not-enough`) → aviso na tela atual.
- `GameHeader`: `confirmLeave` com `stage === 'playing'`; `onleave` manda `leave` e fecha o cliente.
- `keepScreenOn()` enquanto conectado à sala.
- Chip "Reconectando…" quando `status === 'reconnecting'`; aviso "Esperando a <anfitrião> voltar" quando o membro anfitrião está desconectado.
- Anfitrião com `history` na visão → `writeItem(localStorage, HISTORY_KEY, serializeHistory(history))` a cada mudança.

- [ ] **Step 3: Espera e rodada**

- Espera: código grande, "Compartilhar link" (mesmo `navigator.share`/clipboard do Paleta), lista de membros (anfitrião marcado, desconectado marcado). Anfitrião: "Começar" (desabilitado com < 2) e "Tirar" em cada outro membro (`confirm('Tirar o <nome> da sala?')` → `remove`). Outros: "Esperando a <anfitrião> começar".
- Rodada: card da pergunta (Chip da categoria com a cor dela, "atualizado em" se `asOf`, aviso de recomeço se `restarted`), campo com `inputmode="decimal"`, prévia `Seu chute: <formatValue>` ou dica "Use vírgula pra decimal" quando `parseGuess` falha com texto não vazio; "Enviar" manda `game`/`guess`. Depois de enviar: "Você chutou <valor>". Eliminado/espectador: "Você tá fora. Assiste aí.". Lista "Já chutaram (n/m)" com ✓ e …. Anfitrião: "Revelar agora" (só se falta alguém; `confirm` nomeando quem perde, ex. "Revelar agora? Davi e Edu perdem 1 vida."), "Pular pergunta" (confirm simples se alguém já chutou), "Encerrar partida" (`confirm('Encerrar a partida agora? O placar fica como está.')` → `finish`), "Tirar" nos membros.
- `aguardando`: "Partida em andamento. Você entra na próxima."

- [ ] **Step 4: Revelação, régua e fim**

- `Regua.svelte`: faixa com borda (`--border`), marcadores em `--ink`, resposta destacada em `--teal`, posições com `rulerPercent`; chutes iguais num marcador só com os nomes juntos; rótulos sem sobreposição com até 12 nomes num celular em retrato (alternar acima/abaixo ou empilhar). Sem gradiente.
- Abaixo: lista de `result.entries` ("Edu errou por 16 anos" com `formatValue`; "não chutou" para `guess: null`), Card laranja para quem saiu, amarelo para quem perdeu vida. Anfitrião: "Próxima pergunta", ou "Ver quem ganhou" quando sobrou 1 vivo.
- Fim: `FinalScoreboard` com `scoreEntries(players)` e `formatScore` como no Se passou ("♥ N" vivo, "saiu na rodada N", "desistiu na rodada N" se `left`); `onplayagain` só para o anfitrião (manda `start`); os outros veem "Esperando a <anfitrião> começar outra".

- [ ] **Step 5: Verify**

Run: `npm run check && npm run build`
Expected: sem erros; existe `build/chutometro/index.html`.

Manual (`npm run server:dev` + `npm run dev -- --host`, 3 abas/celulares): partida completa até o placar; reload no meio volta no lugar; abrir em aba anônima com o mesmo nome assume o lugar; "Revelar agora" com gente faltando; "Tirar" e "Encerrar"; jogar de novo na mesma sala; parar o servidor mostra "Reconectando…" e volta; anfitrião com aba fechada mostra "Esperando a … voltar".

- [ ] **Step 6: Commit**

```bash
git add src/routes/chutometro src/lib/games/chutometro/Regua.svelte src/lib/games/index.ts src/lib/components/FinalScoreboard.svelte
git commit -m "feat(chutometro): página do jogo e card na home"
```

---

### Task 9: CLAUDE.md e verificação final

**Files:**
- Modify: `CLAUDE.md`

- [ ] **Step 1: Update `CLAUDE.md`**

Stack (servidor Cloudflare, PartyServer, `SALA_HOST`), comandos (`sala:test`, `server:dev`, `server:check`, `server:deploy`, `server:smoke`), estrutura (`server/`, `src/lib/sala/`, `src/lib/games/chutometro/`, `src/lib/utils/{storage,format,wakeLock}.ts`, `src/env.ts`), seção "Como adicionar um jogo de sala" (módulo `GameModule` puro + registro em `server/modules.ts` + página com `SalaClient`; o que pode e não pode importar), e a regra de dev local com celulares (`--ip 0.0.0.0` / `--host`, `server/.dev.vars`).

- [ ] **Step 2: Full verification**

Run: `npm run sala:test && npm run paleta:test && npm run escudos:test && npm run server:check && npm run check && npm run build`
Expected: tudo passa.

- [ ] **Step 3: Commit**

```bash
git add CLAUDE.md
git commit -m "docs: salas no servidor e Chutômetro no CLAUDE.md"
```

Depois do merge na `main`: o CI publica servidor e site; partida real com 2+ celulares.
