# Paleta na sala — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Paleta jogado em sala no servidor (cada um no seu celular, mural de cores por rodada, placar pela soma
das notas escondidas, tempos do anfitrião), com o modo sozinho intacto e o código-semente removido.

**Architecture:** Módulo puro `createPaletaModule` (GameModule) guarda horários na hora do servidor; os celulares
calculam as fases com `serverNow()` (diferença de relógio vinda do `now` do snapshot) e avisam o servidor no
prazo (`lock` automático, `close`). A página `paleta/` monta `PaletaSala` ou `PaletaSolo`, que compartilham
peças de tela extraídas da página de hoje.

**Tech Stack:** SvelteKit 3 + Svelte 5 (runes), TypeScript estrito, PartyServer/partysocket, `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-18-paleta-sala-design.md`

## Global Constraints

- Regras do `CLAUDE.md`: só runes; imports `#lib/...` com extensão; links com `resolve`; tokens de `app.css`;
  alvos ≥ `--tap-size`; telas em `.stage` + `{#key}` + `screenIn`/`screenOut` (+ `settleTaps` quando a tela
  seguinte tem botão no mesmo lugar); copy no imperativo de "você".
- O que o servidor importa (`src/lib/sala/*.ts` menos `client.svelte.ts`/`session.svelte.ts`, `module.ts` do
  Paleta e tudo o que ele importa) não importa Svelte (nem tipo), `$app`, `#lib/components` nem JSON.
- Estado do módulo em JSON puro: sem `undefined`, `Map`, `Date` (use `null`).
- Módulo nunca lança por entrada da rede: devolve `{ ok: false, reason }`.
- `PROTOCOL_VERSION` **não** sobe (`'paleta'` em `ROOM_GAME_IDS` e `now` no snapshot são aditivos).
- Constantes: `SALA_COUNT_MS = 4000`, `SALA_RESULT_MS = 8000`, `CLOSE_GRACE_MS = 1500`,
  `LOCK_EARLY_MS = 1000`; memorizar 1000–10000, padrão 5000; pintar 3000–30000, padrão 10000; passo 1000.
- Sala: `minPlayers: 2`, `maxPlayers: 12`. Registro do Paleta: `minPlayers: 1`, `maxPlayers: 12`.
- Nenhuma nota de rodada na tela ou na visão da sala; totais só com `isOver`.
- Nada de código-semente sobrando (`code.ts`, `MatchKind`, `MatchCode`, `CodeError`, `phaseAt`,
  `adjustsFinished`, telas de criar/entrar com código).
- Antes de encerrar cada task de código: `npm run check`. No fim: `npm run check && npm run build &&
  npm run sala:test && npm run paleta:test && npm run previews:test && npm run server:check`.
- Commits pequenos no branch `paleta-sala`, mensagens no estilo do repositório (`feat(paleta): …`), terminando
  com `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Sem push.

## Review Focus

1. Celular com a tela apagada no prazo e que volta no meio da rodada seguinte: cai na fase certa, com as barras
   na posição inicial da rodada nova (o palpite local é por rodada). Teste: `salaPhaseAt` e `salaDuty` (Task 2).
2. `lock` automático e `close` saem uma vez por rodada / no máximo a cada 2s, nunca a cada quadro. Teste:
   `salaDuty` (Task 2).
3. Alguém sai com todos os outros já travados: a rodada fecha sem esperar o prazo. Teste: `leave + close`
   (Task 3) e `salaDuty` pedindo `close` quando todos os que restam travaram (Task 2).
4. Fim da última rodada: a sala vai para `ended` mas o celular mostra o resultado por 8s antes do placar; quem
   entrou no meio (`me: null`) vê o placar sem "Suas rodadas". Teste: `salaPhaseAt` com `open: null` (Task 2).
5. Relógio do celular muito adiantado/atrasado: as fases seguem `serverNow()`, amostras velhas saem da janela.
   Teste: `clock.test.ts` (Task 1).

---

### Task 1: Hora do servidor na sala

**Files:**
- Create: `src/lib/sala/clock.ts`, `tests/sala/clock.test.ts`
- Modify: `src/lib/sala/protocol.ts` (`RoomSnapshot`), `src/lib/sala/room.ts:289` (`roomSnapshot`),
  `server/sala.ts:116`, `src/lib/sala/client.svelte.ts`, `tests/sala/room.test.ts:303-325`

**Interfaces:**
- Produces:
  - `RoomSnapshot.now: number` (hora do servidor no envio).
  - `roomSnapshot(state, clientId, module, now: number): RoomSnapshot`.
  - `clock.ts`: `interface ClockSample { at: number; offset: number }`;
    `addClockSample(samples: readonly ClockSample[], sample: ClockSample, windowMs?: number): ClockSample[]`
    (descarta amostras com `at < sample.at - windowMs`, padrão `CLOCK_WINDOW_MS = 30000`; guarda no máximo 20);
    `clockOffset(samples: readonly ClockSample[]): number` (maior `offset`; `0` sem amostras).
  - `SalaClient.serverNow(): number` = `Date.now() + clockOffset(samples)`. A cada snapshot com `now` numérico,
    amostra `{ at: Date.now(), offset: snapshot.now - Date.now() }`. Sem `now`: não amostra.

- [ ] **Step 1: Testes que falham** — `tests/sala/clock.test.ts`:
  - `clockOffset([])` → `0`.
  - maior offset vence: amostras `{at:0,offset:-120}`, `{at:1000,offset:-40}`, `{at:2000,offset:-90}` → `-40`.
  - janela: depois de `addClockSample` com `at: 40000`, a amostra `at: 0` some (`clockOffset` passa a ignorar
    o `-40` de `at: 1000`); resultado é o offset da nova amostra se for a única na janela.
  - limite de 20: adicionar 25 amostras na janela guarda as 20 mais recentes.
  - `tests/sala/room.test.ts`: `roomSnapshot(room, 'c1', fakeModule, 1234).now === 1234` (atualizar as chamadas
    existentes com um `now`).
- [ ] **Step 2:** `node --test tests/sala/clock.test.ts tests/sala/room.test.ts` → falha (módulo inexistente /
  `now` undefined).
- [ ] **Step 3:** Implementar `clock.ts`, `now` no `RoomSnapshot` e no `roomSnapshot`, `Date.now()` em
  `server/sala.ts`, amostras e `serverNow()` no `SalaClient` (amostras em campo privado comum, não `$state`).
- [ ] **Step 4:** `npm run sala:test && npm run server:check && npm run check` → tudo passa.
- [ ] **Step 5:** Commit `feat(sala): hora do servidor no snapshot e relógio acertado no cliente`.

### Task 2: Modos sem JSON, catálogo do site, tipos e calendário da sala

**Files:**
- Create: `src/lib/games/paleta/catalog.ts`, `src/lib/games/paleta/swatches.ts`, `tests/paleta/timeline.test.ts`
- Modify: `src/lib/games/paleta/modes.ts`, `types.ts`, `timeline.ts`, `demo.ts` (só imports, se preciso),
  `ClassicSwatch.svelte`, `FiguraSwatch.svelte`, `ModeDemo.svelte` (import do `SwatchProps`),
  `tests/paleta/modes.test.ts`, `tests/paleta/demo.test.ts`, `src/lib/utils/seeded.ts` (comentário)

**Interfaces:**
- Produces (`modes.ts`, sem import de JSON): `MIN_ROUNDS`, `MAX_ROUNDS`, `DEFAULT_ROUNDS`, `classicMode`,
  `createFigurasMode(opts)`, `type FiguraEntry = Pick<Figura, 'id' | 'name' | 'target'>`,
  `interface PaletaFiguras { escudos: readonly FiguraEntry[]; marcas: readonly FiguraEntry[] }`,
  `createModes(figuras: PaletaFiguras): readonly PaletaModeLogic[]` (Clássico, Brasileirão, Marcas, nessa
  ordem, com os nomes/blurbs de hoje), `findMode(modes, id): PaletaModeLogic | undefined`.
  Sai `codeIndex`, `getModeByCodeIndex`, e os `brasileiraoMode`/`marcasMode` de módulo.
- Produces (`catalog.ts`, só do site e dos testes; importa os JSONs `with { type: 'json' }`):
  `PALETA_FIGURAS: PaletaFiguras`, `MODES = createModes(PALETA_FIGURAS)`, `getMode(id): PaletaModeLogic`
  (lança se não existe, como hoje).
- Produces (`swatches.ts`, só do site): `SwatchProps` (movido de `types.ts`, sem mudança),
  `SWATCHES: Record<PaletaModeId, Component<SwatchProps>>`,
  `preloadItems(mode: PaletaModeId, items: readonly unknown[]): void` (figuras chamam `preloadFiguras`).
- Produces (`types.ts`, sem import do Svelte): `ModeTimings` vira `{ countMs: number; showMs: number }`
  (Clássico 4000/5000, figuras 4000/0). Saem `MatchKind`, `MatchCode`, `DecodeResult`, `CodeError`,
  `TimelinePoint`. `PaletaStage = 'setup' | 'playing'`, `PaletaScreen = 'setup' | RoundPhase | 'summary'`.
  Tipos da sala:
  ```ts
  export interface PaletaSalaSettings { mode: PaletaModeId; rounds: number; showMs: number; adjustMs: number }
  export interface PaletaSalaPlayer { id: string; name: string; left: boolean }
  export type PaletaSalaAction = { type: 'lock'; round: number; guess: Hsv } | { type: 'close'; round: number };
  export interface PaletaSalaOpenView {
  	index: number; startsAt: number; item: FiguraItem | null; label: string | null; start: Hsv;
  	/** Só no Clássico; null nos modos de figura. */
  	target: Rgb8 | null;
  	locked: string[];
  }
  export interface PaletaSalaResult { id: string; guess: Rgb8; position: number }
  export interface PaletaSalaClosedView {
  	index: number; closedAt: number; target: Rgb8; item: FiguraItem | null; label: string | null;
  	/** Ordenado pela posição (empate na ordem de entrada). */
  	results: PaletaSalaResult[];
  }
  export interface PaletaSalaView {
  	mode: PaletaModeId; rounds: number; showMs: number; adjustMs: number; startedAt: number;
  	players: PaletaSalaPlayer[]; me: string | null;
  	open: PaletaSalaOpenView | null; closed: PaletaSalaClosedView[];
  	/** Só quando a partida acabou: soma das notas de quem não saiu. */
  	totals: { id: string; score: number }[] | null;
  	finished: boolean;
  }
  ```
- Produces (`timeline.ts`): `phaseSequence(t: ModeTimings)` (sozinho: contagem, memorização se `showMs > 0`,
  ajuste `null`, resultado `null`); `countdownLabel`, `formatSeconds` ficam; saem `phaseAt`, `adjustsFinished`.
  Novos: as constantes da sala (Global Constraints), `SHOW_MS = { min: 1000, max: 10000, default: 5000 }`,
  `ADJUST_MS = { min: 3000, max: 30000, default: 10000 }`, `TIME_STEP_MS = 1000`;
  `roundSchedule(startsAt: number, showMs: number, adjustMs: number): { startsAt; showAt; adjustAt; deadline }`;
  `type SalaPhase = 'count' | 'show' | 'adjust' | 'revealing' | 'result' | 'summary'`;
  `salaPhaseAt(view: PaletaSalaView, now: number): { phase: SalaPhase; round: number; remainingMs: number; totalMs: number | null }`;
  `salaDuty(view: PaletaSalaView, now: number, sent: SalaSent): SalaDuty | null` com
  `interface SalaSent { lockRound: number; closeRound: number; closeAt: number }` (inicial `-1, -1, -Infinity`) e
  `type SalaDuty = { type: 'lock'; round: number } | { type: 'close'; round: number }`.

`salaPhaseAt`: se a última rodada fechada tem `now < closedAt + SALA_RESULT_MS` → `result` dela. Senão, com
`open`: pelas bordas de `roundSchedule(open.startsAt, view.showMs, view.adjustMs)` → `count` (também quando
`now < startsAt`, com `remainingMs` limitado a `SALA_COUNT_MS`), `show` (só se `showMs > 0`), `adjust`,
`revealing` (depois do prazo, `remainingMs = 0`, `totalMs = null`). Sem `open` → `summary`
(`round = closed.length`).

`salaDuty` (só para quem joga: `me` não nulo, não saiu, e está no `open`):
- `lock` se `now ≥ deadline`, eu não travei e `sent.lockRound !== open.index`;
- `close` se `open.locked` contém todos os jogadores que não saíram, ou `now ≥ deadline + CLOSE_GRACE_MS + 300`;
  e (`sent.closeRound !== open.index` ou `now ≥ sent.closeAt + 2000`);
- senão `null`. `lock` tem prioridade sobre `close`.

- [ ] **Step 1: Testes que falham** — `tests/paleta/timeline.test.ts`, com uma visão de exemplo (Clássico,
  `showMs 5000`, `adjustMs 10000`, `startedAt 1000`, rodada 0 aberta com `startsAt 1000`, jogadores `a`, `b`,
  `me: 'a'`):
  - `roundSchedule(1000, 5000, 10000)` → `{ startsAt: 1000, showAt: 5000, adjustAt: 10000, deadline: 20000 }`;
    com `showMs 0` → `showAt === adjustAt === 5000`.
  - `salaPhaseAt` em 999 → `count` (remaining 4000), 1000 → `count`, 4999 → `count`, 5000 → `show`,
    10000 → `adjust` (remaining 10000, total 10000), 20000 → `revealing`.
  - sem memorização (`showMs 0`): 5000 → `adjust`.
  - rodada 0 fechada em 15000 e rodada 1 aberta com `startsAt 23000`: 15000 → `result` (round 0, remaining 8000),
    22999 → `result`, 23000 → `count` (round 1).
  - `open: null`, última fechada em 15000: 20000 → `result`; 23000 → `summary` (round = `closed.length`).
  - `salaDuty` em 19999 → `null`; 20000 → `lock` round 0; com `sent.lockRound 0` → `null` até 21800, em 21800 →
    `close`; com `sent = { closeRound: 0, closeAt: 21800 }` → `null` em 23799, `close` em 23800.
  - `salaDuty` com `open.locked = ['b']` e `b` sozinho (`a` saiu) não vale (eu saí → `null`); com `a` e `b`
    em `locked` em 12000 → `close`.
  - `salaDuty` com `me: null` → `null`.
  - `tests/paleta/modes.test.ts`/`demo.test.ts`: trocar `brasileiraoMode`/`marcasMode`/`MODES`/
    `getModeByCodeIndex` por `createModes` com listas de teste ou `catalog.ts`; o teste de `codeIndex` sai; o
    resto (sorteio sem repetir, faixas de cor, `maxRounds`) continua.
- [ ] **Step 2:** `npm run paleta:test` → falha.
- [ ] **Step 3:** Implementar. `PaletaGame` e a página ainda usam o que saiu: ajuste só os imports deles
  (`catalog.ts`, `swatches.ts`) para o `npm run check` passar; a partida com código continua funcionando até
  a Task 4 **ou** pode quebrar a compilação dela — se quebrar, faça a Task 4 antes do commit desta.
- [ ] **Step 4:** `npm run paleta:test && npm run previews:test && npm run check` → passa.
- [ ] **Step 5:** Commit `refactor(paleta): modos sem JSON, catálogo do site e calendário da sala`.

### Task 3: Módulo do Paleta e servidor

**Files:**
- Create: `src/lib/games/paleta/module.ts`, `tests/paleta/module.test.ts`
- Modify: `src/lib/sala/protocol.ts:10` (`ROOM_GAME_IDS` + `'paleta'`), `server/modules.ts`,
  `package.json` (`sala:test` inclui `tests/paleta/module.test.ts`)

**Interfaces:**
- Consumes: `createModes`, `findMode`, `PaletaFiguras` (Task 2); `roundSchedule`, constantes, `SHOW_MS`,
  `ADJUST_MS`, `TIME_STEP_MS` (Task 2); `hsvToRgb8`, `scoreColors` (`color.ts`); `GameModule` (`#lib/sala/module.ts`).
- Produces: `createPaletaModule(figuras: PaletaFiguras): PaletaModule`, com
  `type PaletaModule = GameModule<PaletaSalaState, PaletaSalaAction, PaletaSalaView, null, PaletaSalaSettings>`.
  `PaletaSalaState` (exportado de `types.ts`):
  ```ts
  export interface PaletaSalaRound { target: Rgb8; item: FiguraItem | null; label: string | null; start: Hsv }
  export interface PaletaSalaClosed { closedAt: number; guesses: Record<string, Rgb8>; scores: Record<string, number> }
  export interface PaletaSalaState {
  	mode: PaletaModeId; showMs: number; adjustMs: number; startedAt: number;
  	plan: PaletaSalaRound[]; players: PaletaSalaPlayer[];
  	closed: PaletaSalaClosed[];          // a rodada aberta é closed.length
  	open: Record<string, Rgb8>;          // palpites travados da rodada aberta
  	finished: boolean;
  }
  ```
  `showMs` do estado já é o efetivo (0 nos modos de figura). Início da rodada aberta:
  `closed.length === 0 ? startedAt : closed.at(-1).closedAt + SALA_RESULT_MS`.

Regras (spec §3): `lock` aceito para `round === closed.length`, jogador que não saiu, ainda não travou, partida
não acabou, `h ∈ [0,360)`, `s,v ∈ [0,1]` finitos, `now ≥ adjustAt − LOCK_EARLY_MS`; aceito depois do prazo
enquanto a rodada está aberta; guarda `hsvToRgb8(guess)`; fecha em `now` se todos os que não saíram travaram.
`close` aceito para a rodada aberta se todos os que não saíram travaram ou `now ≥ deadline + CLOSE_GRACE_MS`.
Fechar: quem não saiu e não travou recebe `hsvToRgb8(start)`; `scores` por `scoreColors(target, guess)`; só
jogadores que não saíram entram. Posição = 1 + número de notas estritamente maiores. `leave` marca `left` (não
fecha). `finish` marca `finished`. `isOver`: `finished` || todas fechadas || todos saíram. `carry` → `null`,
`parseCarry` → `null`. `start`: plano de `mode.draw(rounds, ctx.rng)` com `item ?? null`, `label ?? null`;
jogadores na ordem recebida; `startedAt = ctx.now`. Visão: spec §3 (`open` nulo quando `isOver`; `target` do
`open` só se `showMs > 0`; `locked` = ids em `open`, na ordem dos jogadores; `totals` só com `isOver`).

- [ ] **Step 1: Testes que falham** — `tests/paleta/module.test.ts` com `FIGURAS` de teste (3 escudos, 3 marcas),
  `ctx = (now) => ({ rng: createSeededRng(7), now })`, jogadores `a` Ana, `b` Beto, `c` Caio, settings
  Clássico/3 rodadas/5000/10000, `start` em `now = 1000` (prazo da rodada 0 = 20000):
  - `parseSettings`: padrão `{ mode: 'classico', rounds: 5, showMs: 5000, adjustMs: 10000 }` aceito;
    recusa `rounds 2`, `rounds 11`, rodadas acima do `maxRounds` de um modo de figura com 3 figuras (`rounds 4`
    em `brasileirao` → `null`), `showMs 500`, `showMs 1500`, `adjustMs 31000`, modo `'xadrez'`, chave a mais,
    não-objeto.
  - `parseAction`: aceita `lock` e `close` válidos; recusa `round` não inteiro, `guess` sem `v`, tipo
    desconhecido.
  - `start`: 3 rodadas no plano, `start` igual para todos (vem do plano), figura: `item` com `collection` e
    `label` preenchidos; Clássico: `item` e `label` `null`; `JSON.parse(JSON.stringify(state))` deep-equal ao
    estado (JSON puro).
  - `lock` em 8999 recusado; em 9000 aceito; segundo `lock` do mesmo jogador recusado; `round: 1` recusado;
    jogador `z` recusado; `h: 360` e `s: NaN` recusados.
  - todos travam em 12000 → `closed[0].closedAt === 12000`; visão: rodada 1 aberta com `startsAt 20000`.
  - `close` em 21499 com `c` sem travar → recusado; em 21500 → fecha; `c` recebe `hsvToRgb8(plan[0].start)`.
  - `lock` de `b` em 20500 (depois do prazo, rodada aberta) aceito.
  - `leave(c)` com `a` e `b` travados → rodada continua aberta; `close` em 13000 aceito; `c` fora de `scores`.
  - posições com empate: notas 900, 900, 400 → posições 1, 1, 3 (forçar palpites iguais para `a` e `b`).
  - `finish` no meio da rodada 1 → `isOver`; visão `open: null`, `closed.length 1`, `totals` com 3 entradas.
  - `isOver` ao fechar a 3ª rodada; `totals` = soma das 3 notas por jogador.
  - visão antes do fechamento: sem palpites de ninguém (`JSON.stringify(view)` não contém o RGB do palpite
    de `b`); figura: `open.target === null`; Clássico: `open.target` = alvo da rodada; `totals === null`;
    nenhuma `score` em lugar nenhum da visão durante a partida (`!JSON.stringify(view).includes('score')`).
  - todos saem → `isOver`.
- [ ] **Step 2:** `node --test tests/paleta/module.test.ts` → falha (módulo inexistente).
- [ ] **Step 3:** Implementar `module.ts` (sem import de JSON, nem de `catalog.ts`/`swatches.ts`).
- [ ] **Step 4:** `'paleta'` em `ROOM_GAME_IDS`; `paleta: createPaletaModule(PALETA_FIGURAS)` em
  `server/modules.ts` (import de `catalog.ts`); `sala:test` com o arquivo novo.
- [ ] **Step 5:** `npm run sala:test && npm run server:check && npx wrangler deploy -c server/wrangler.jsonc --dry-run --outdir /tmp/claude-1000/s/148352885475/scratchpad/worker`
  → testes passam, tipos ok, bundle gerado sem erro (confere import de JSON e de `.svelte` fora do bundle).
- [ ] **Step 6:** Commit `feat(paleta): módulo de sala`.

### Task 4: Peças compartilhadas e modo sozinho

**Files:**
- Create em `src/lib/games/paleta/`: `PaletaSolo.svelte`, `ModePicker.svelte`, `Countdown.svelte`,
  `TimerBar.svelte`, `MemorizeScreen.svelte`, `PaintScreen.svelte`, `ResultPair.svelte`, `RoundRow.svelte`,
  `RoundDialog.svelte`
- Modify: `game.svelte.ts` (só sozinho), `src/routes/paleta/+page.svelte`
- Delete: `src/lib/games/paleta/code.ts`

**Interfaces (props; CSS de cada peça sai da página de hoje junto com a marcação):**
- `ModePicker` `{ mode: PaletaModeId; rounds: number; onmode(id); onrounds(n); extra?: Snippet }`: cards de modo
  com `ModeDemo` no escolhido e o slider de rodadas (máximo do modo); `extra` entra depois das rodadas (sliders de
  tempo da sala). Sorteia as prévias (`pickDemo`) e pré-carrega as figuras delas.
- `Countdown` `{ remainingMs: number }`: a caixa "Prepare-se, 3, 2, 1".
- `TimerBar` `{ remainingMs: number; totalMs: number; prefix?: string }`.
- `MemorizeScreen` `{ mode; target: Rgb8; item; timer?: Snippet }`: memorização com o Chip "Decore essa cor".
- `PaintScreen` `{ mode; item; label: string | null; guess: Hsv; locked: boolean; lockText: string; onguess(hsv); onlock(); top?: Snippet; below?: Snippet }`:
  barras, prévia, "Travar"; `top` (tempo ou dica), `below` (o "Faltam…" da sala).
- `ResultPair` `{ mode; target: Rgb8; guess: Rgb8; item; guessLabel: string; position?: number | null }`:
  "Era essa / Você fez"; com `position`, badge no canto do palpite (amarelo se 1).
- `RoundRow` `{ mode; number; target; guess; item; label; onclick; trailing: Snippet }`: linha do resumo.
- `RoundDialog` `{ open: boolean; onclose(); children: Snippet }`: o `<dialog>` com fechar no fundo.
- `PaletaSolo` `{ onexit(): void }`. `PaletaGame`: `stage: 'setup' | 'playing'` começando em `'setup'`;
  saem `kind`, `code`, `codeError`, `openSolo`, `openCreate`, `openJoin`, `createMatch`, `joinMatch`, `begin`,
  `#syncCode`, `#startedAt`; `back()` some (o "Voltar" chama `onexit`); `playAgain()` volta a `'setup'`.

- [ ] **Step 1:** Extrair as peças da página de hoje sem mudar marcação/copy/estilo do modo sozinho.
- [ ] **Step 2:** `PaletaSolo` com o fluxo sozinho (escolha → partida → resumo), usando as peças. "Voltar" na
  escolha chama `onexit`; "Jogar de novo" volta à escolha.
- [ ] **Step 3:** Página: provisoriamente só `PaletaSolo` (`onexit` vai para `resolve('/')`); apagar `code.ts`.
- [ ] **Step 4:** `npm run check && npm run build && npm run paleta:test` → passa; `grep -rn "code.ts\|MatchKind\|phaseAt\|joinMatch" src tests` sem resultados do Paleta.
- [ ] **Step 5:** Conferir no navegador (`npm run dev`): uma partida sozinho no Clássico e uma no Brasileirão, do
  começo ao resumo, com o diálogo de uma rodada.
- [ ] **Step 6:** Commit `refactor(paleta): peças de tela compartilhadas e modo sozinho em componente`.

### Task 5: Modo sala

**Files:**
- Create: `src/lib/games/paleta/PaletaSala.svelte`, `src/lib/games/paleta/Mural.svelte`
- Modify: `src/routes/paleta/+page.svelte`, `src/lib/games/index.ts` (`maxPlayers: 12`)

**Interfaces:**
- Consumes: `SalaSession`, telas `#lib/sala/ui/*`, `client.serverNow()` (Task 1); `salaPhaseAt`, `salaDuty`,
  `SalaSent` (Task 2); peças da Task 4; `PaletaSalaView`, `PaletaSalaSettings`.
- `Mural` `{ mode; item; entries: { id: string; name: string; guess: Rgb8; position: number; me: boolean }[] }`:
  grade de 3 colunas (mockup v2), posição no canto, 1º em amarelo, `me` com `--border` + `--shadow-sm` e
  "(você)" no nome.
- `PaletaSala` `{ onsolo(): void }`. Página: `let mode = $state<'sala' | 'solo'>('sala')`; `PaletaSolo` com
  `onexit={() => (mode = 'sala')}`.

Telas (spec §5–6; `screen` derivado de `session.screen` + `salaPhaseAt(view, client.serverNow())` num
`requestAnimationFrame` enquanto `stage === 'playing'` ou o último resultado ainda corre):
- Entrada: `SalaEntrada` com `intro` (card com a descrição do Paleta) e `extra` "Jogar sozinho" → `onsolo`.
- Espera (`SalaEspera` `actions`): anfitrião com `ModePicker` + `extra` (sliders "Memorizar" só no Clássico e
  "Pintar", `ColorSlider` com `HUE_TRACK`, valor em segundos) e "Começar" (desabilitado com < 2). Mudança →
  `session.sendRoom({ t: 'settings', settings })` no máximo a cada 250ms (o último valor sempre vai). Os outros:
  card "Clássico · 5 rodadas · memorizar 5s · pintar 10s" (memorizar só no Clássico), `ModeDemo` do modo,
  "Esperando <anfitrião> começar.".
- Partida: `Countdown`; `MemorizeScreen` com `TimerBar`; `PaintScreen` com `TimerBar` e `below` = "Faltam Beto e
  Lia" (`joinNames`; sem ninguém faltando, nada); travado: `lockText` "Travada. Esperando o resto."; revelando:
  card "Revelando…"; resultado: `round-label` (figura), `ResultPair` (posição) + `Mural`, `TimerBar` "Próxima em "
  / "Placar em " na última.
- Palpite local por rodada: `{ round, hsv }` reiniciado com `open.start` quando `open.index` muda.
  A cada quadro, `salaDuty` → `session.send({ type: 'lock', round, guess })` ou `{ type: 'close', round }`,
  atualizando `SalaSent`. "Travar" manda `lock` e marca `sent.lockRound`.
- Fim (`session.screen === 'fim'`, depois de `salaPhaseAt` dar `summary`): `FinalScoreboard` com `entries` dos
  `totals` (nome do jogador), `maxScore = closed.length * 1000`, `formatScore` em pt-BR, sem `onplayagain`;
  "Suas rodadas" (`RoundRow` com `trailing` = posição "2º") só se `me` jogou; toque abre `RoundDialog` com
  `ResultPair` + `Mural` daquela rodada. Anfitrião: "Jogar de novo" (`session.start()`) e "Trocar modo ou
  tempos" (abre a espera com os controles: estado local `editing`, "Começar" ali); outros: "Esperando
  <anfitrião>…".
- `SalaAguardando` com "Partida em andamento. Você entra na próxima.".
- Cabeçalho: `GameHeader` com `confirmLeave` na partida (jogando), `leaveMessage` "Sair da sala? Na partida, isso
  conta como desistência.", `onleave={() => session.leave()}`; chip "Reconectando…" (laranja) ou
  `${round + 1}/${rounds}` na partida.
- Pré-carga: `preloadItems(view.mode, plano)` — a visão só traz o `item` da rodada aberta e das fechadas; pré-carregar
  o `item` aberto assim que chega (a contagem dá 4s).

- [ ] **Step 1:** `Mural.svelte`.
- [ ] **Step 2:** `PaletaSala.svelte` e a página com os dois modos; `maxPlayers: 12` no registro.
- [ ] **Step 3:** `npm run check && npm run build` → passa.
- [ ] **Step 4:** Teste de ponta a ponta local: `npm run server:dev` (com `server/.dev.vars`) e um script
  descartável no scratchpad, nos moldes de `scripts/sala/smoke.ts`, com 2 clientes: criar sala `paleta`, ajustar
  `settings` (`adjustMs 3000`, `rounds 3`), começar, `lock` dos dois na rodada 0 → snapshot com
  `closed.length 1` e posições; rodada 1: só um trava, o outro não, `close` depois do prazo + folga → fecha;
  conferir `now` no snapshot. Saída esperada: todas as checagens "ok".
- [ ] **Step 5:** Conferir no navegador com duas abas (perfis/anônima para ids diferentes) contra o
  `server:dev`: criar, entrar, ajustar tempos, partida inteira no Clássico e no Marcas, sair no meio, jogar de
  novo.
- [ ] **Step 6:** Commit `feat(paleta): modo sala`.

### Task 6: Documentação e verificação final

**Files:**
- Modify: `CLAUDE.md`

- [ ] **Step 1:** `CLAUDE.md`: estrutura do Paleta (`module.ts`, `catalog.ts`, `swatches.ts`, peças, `PaletaSala`/
  `PaletaSolo`, `code.ts` fora, `timeline.ts` com calendário da sala), `paleta/+page.svelte` ("sala e sozinho"),
  `#lib/sala/clock.ts`, `sala:test` cobrindo o Paleta, `seeded.ts` ("gerador com semente, usado nos testes"), e
  em "Como adicionar um jogo de sala" um parágrafo de jogo com tempo (horários na hora do servidor,
  `client.serverNow()`, ações com marca de rodada, rodada fechada por aviso dos celulares com folga).
- [ ] **Step 2:** `npm run check && npm run build && npm run sala:test && npm run paleta:test && npm run previews:test && npm run server:check` → tudo passa; `ls build/paleta/index.html`.
- [ ] **Step 3:** Commit `docs: Paleta na sala no CLAUDE.md` (junto com a spec e este plano).
