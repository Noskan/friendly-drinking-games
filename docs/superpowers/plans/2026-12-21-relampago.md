# Relâmpago Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Jogo de sala com provas de reflexo de poucos segundos (Sinal verde, Cronômetro cego, Metralhadora); o
pior de cada prova perde um copinho, o último com copinho ganha.

**Architecture:** Módulo puro com vidas (molde do Chutômetro) e relógio pela hora do servidor (molde do Paleta): a
prova guarda `openedAt`, as bordas e a fase saem dela; o aparelho mede com `performance.now()` e manda um número. A
próxima prova é sorteada no fechamento, com `openedAt` 7s à frente. Uma peça Svelte por prova.

**Tech Stack:** SvelteKit 3, Svelte 5 (runes), TypeScript estrito, `node --test`, PartyServer.

**Spec:** `docs/superpowers/specs/2026-12-21-relampago-design.md`

## Global Constraints

- Id `relampago`, rota `relampago/`, emoji ⚡, cor `yellow`, 2–12 pessoas, no registro depois do Vai na onda.
- 3 copinhos. `ANNOUNCE_MS = 5000`, `RESULT_MS = 7000`, `CLOSE_GRACE_MS = 1500`.
- Sinal verde: atraso sorteado entre `1500` e `5000` ms, janela de `2000` ms, reflexo abaixo de `100` ms = queimou.
- Cronômetro cego: alvo `10000` ms, relógio visível por `3000` ms, limite `20000` ms.
- Metralhadora: `5000` ms, no máximo `200` cliques.
- Módulo e regras sem Svelte, `$app`, componentes nem JSON. Estado JSON puro. Vale clique, toque, espaço e Enter.
- Animação e translação só em `prefers-reduced-motion: no-preference`; a troca laranja→verde é cor, não animação.

## Review Focus

- Clique no instante exato da troca para verde (mesmo quadro): conta como reflexo de 0 ms, que é queimou, não vitória.
- Espaço segurado (auto-repeat) na Metralhadora: só conta pressionar, `repeat` é ignorado.
- Aba escondida durante a prova: ao voltar depois do prazo, nada é mandado sozinho além do `close`; o resultado fica como "não fez".
- Resultado chegando para a prova seguinte antes do `openedAt` dela, ou depois do prazo + folga: recusado.
- Todo mundo queima no Sinal verde: ninguém perde copinho.

---

### Task 1: Tipos e regras

**Files:**
- Create: `src/lib/games/relampago/types.ts`, `src/lib/games/relampago/rules.ts`
- Test: `tests/relampago/rules.test.ts`

**Interfaces:**
- Produces (types): `ProvaKind = 'sinal' | 'cego' | 'metralhadora'`; `RelampagoPlayer {id,name,lives,eliminatedRound: number | null,left}`; `RelampagoProva {index,kind,openedAt,signalMs,results: Record<string, number | null>}`; `RelampagoEntry {id,name,sent: boolean,value: number | null,lost: boolean}`; `RelampagoResult {index,kind,entries,losers: string[]}`; `RelampagoState {phase: 'playing' | 'end', players, startedAt, prova: RelampagoProva | null, last: RelampagoResult | null, bag: ProvaKind[]}`; `RelampagoAction = {type:'result',prova,value: number | null} | {type:'close',prova}`; `RelampagoSettings = Record<string, never>`; `RelampagoView {phase, startedAt, players: (RelampagoPlayer & {sent})[], me: string | null, prova: Omit<RelampagoProva,'results'> | null, mine: {value: number | null} | null, last}`.
- Produces (rules): constantes da seção Global Constraints; `PROVAS: Record<ProvaKind, {name; emoji; instruction}>`; `cleanValue(kind, value: number | null): number | null | undefined` (undefined = inválido; sinal < 100 vira null); `badness(kind, entry: {sent; value}): number` (menor é melhor, `Infinity` para null ou sem resultado); `provaLosers(kind, entries): string[]`; `sortEntries(kind, entries)` (melhor primeiro); `drawProva(bag, last: ProvaKind | null, rng): {kind, bag}`; `scoreEntries(players): ScoreEntry[]` (como o Chutômetro); `formatResult(kind, entry): string` ("0,231s", "queimou", "não clicou", "9,87s", "não parou", "37 cliques").

- [ ] **Step 1:** Testes: `cleanValue('sinal', 99) === null`, `('sinal', 250) === 250`, `('sinal', 2600) === undefined`, `('cego', 9870) === 9870`, `('cego', null) === undefined`, `('metralhadora', 201) === undefined`, `('metralhadora', 3.5) === undefined`; perdedores: pior perde, empate no pior perdem os dois, todos empatados ninguém, queimou/sem resultado pior que qualquer tempo, cego por distância de 10000 (9800 e 10200 empatam), metralhadora maior é melhor; `drawProva` passa pelas três antes de repetir e nunca repete a anterior na virada; `formatResult` com os textos acima.
- [ ] **Step 2:** `node --test tests/relampago/rules.test.ts` falha.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Teste passa.
- [ ] **Step 5:** Commit `feat(relampago): tipos e regras das provas`.

### Task 2: Relógio

**Files:**
- Create: `src/lib/games/relampago/timeline.ts`
- Test: `tests/relampago/timeline.test.ts`

**Interfaces:**
- Consumes: Task 1.
- Produces: `provaEdges(p: {kind; openedAt; signalMs}): {openedAt; goAt; signalAt: number | null; deadline}`; `RelampagoPhase = 'result' | 'announce' | 'go' | 'closing' | 'end'`; `phaseAt(view: RelampagoView, now): {phase; remainingMs; totalMs: number | null}`; `CloseSent {key: string; at: number}`, `NOTHING_SENT`; `closeDuty(view, now, sent): boolean`; `recordClose(view, now): CloseSent`.

- [ ] **Step 1:** Testes: bordas de cada prova (sinal com `signalMs = 2000` e `openedAt = 1000` → go 6000, sinal 8000, prazo 10000; cego prazo 26000; metralhadora 11000); fases antes do `openedAt` com `last` (`result`, restante até o `openedAt`), anúncio, prova, `closing` depois do prazo, `end`; `closeDuty` falso antes do prazo + 1500 + margem, verdadeiro depois para quem está vivo, falso para eliminado e espectador, verdadeiro com todos os vivos tendo mandado, sem repetir antes de 2s.
- [ ] **Step 2:** Teste falha.
- [ ] **Step 3:** Implementar (molde de `paleta/timeline.ts`; chave do registro `${startedAt}-${index}`).
- [ ] **Step 4:** Teste passa.
- [ ] **Step 5:** Commit `feat(relampago): relógio das provas`.

### Task 3: Módulo de sala

**Files:**
- Create: `src/lib/games/relampago/module.ts`
- Modify: `src/lib/sala/protocol.ts`, `server/modules.ts`, `tests/sala/protocol.test.ts`, `package.json` (`sala:test` com `tests/relampago/*.test.ts`)
- Test: `tests/relampago/module.test.ts`

**Interfaces:**
- Consumes: Tasks 1–2.
- Produces: `createRelampagoModule(): GameModule<RelampagoState, RelampagoAction, RelampagoView, null, RelampagoSettings>`.

- [ ] **Step 1:** Testes: começa com 3 copinhos e prova 1 aberta agora; `result` antes do `openedAt`, de prova errada, repetido, de eliminado, inválido ou depois do prazo + folga: recusado; último vivo a mandar fecha na hora; `close` antes do prazo + folga com gente faltando: recusado, depois: fecha, quem faltou perde; fechamento tira copinho do pior, guarda `last`, sorteia a próxima com `openedAt = agora + 7000`; sobrando 1 vivo: `end` sem prova; visão da prova aberta só diz quem mandou (sem valores alheios) e `mine`; `leave` zera copinhos, tira o resultado da prova aberta e encerra com 1 vivo; `finish` encerra; `parseAction` recusa `value` não numérico.
- [ ] **Step 2:** Testes falham.
- [ ] **Step 3:** Implementar e registrar no protocolo e no servidor.
- [ ] **Step 4:** `npm run sala:test` e `npm run server:check` passam.
- [ ] **Step 5:** Commit `feat(relampago): módulo de sala`.

### Task 4: Provas, página, registro e prévia

**Files:**
- Create: `src/lib/games/relampago/SinalVerde.svelte`, `CronometroCego.svelte`, `Metralhadora.svelte`, `ProvaResultado.svelte`, `preview.ts`, `Preview.svelte`, `src/routes/relampago/+page.svelte`
- Modify: `src/lib/games/index.ts`, `src/lib/games/previews.ts`, `CLAUDE.md`
- Test: `tests/previews/relampago.test.ts`

**Interfaces:**
- Consumes: Tasks 1–3; `countdownLabel` de `paleta/timeline.ts`; `Lives`, `TimerBar`, `FinalScoreboard`; telas de `#lib/sala/ui/`.
- Produces: as três provas com props `{ edges: ReturnType<typeof provaEdges>; serverNow: () => number; onresult: (value: number | null) => void }`; `ProvaResultado` props `{ result: RelampagoResult; players: RelampagoPlayer[]; me: string | null }`.

- [ ] **Step 1:** Teste da prévia: valores da prévia passam por `provaLosers('sinal', …)` e só quem queimou perde; roteiro com volta e instantes fixos.
- [ ] **Step 2:** `npm run previews:test` falha.
- [ ] **Step 3:** Provas: área grande que recebe `pointerdown`, e `keydown` de espaço/Enter na janela (sem `repeat`, com `preventDefault`); mandam uma vez só. Sinal verde: laranja "Espere…" até `signalAt`, verde "AGORA!", reflexo medido do quadro verde. Cronômetro cego: relógio do quadro de `goAt`, visível 3s, depois "?,??", botão "Parar". Metralhadora: contador grande, `TimerBar`, manda a contagem no fim. Página: anúncio (card amarelo com nome, instrução e contagem), prova, "Travado!" em verde com o próprio resultado e quem já foi, resultado com `TimerBar` "Próxima prova em", eliminado assiste, fim com o último resultado e `FinalScoreboard` com copinhos. Registro, prévia e CLAUDE.md.
- [ ] **Step 4:** `npm run previews:test && npm run check && npm run build` passam e existe `build/relampago/index.html`. Partida de 2 abas contra `npm run server:dev`, com as três provas.
- [ ] **Step 5:** Commit `feat(relampago): provas, página, prévia da home e registro`.
