# Vai na onda Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Jogo de sala em que cada um escreve o que acha que a maioria vai escrever; respostas iguais se juntam e
cada um ganha 1 ponto por pessoa no seu grupo.

**Architecture:** Módulo puro (`GameModule`) no molde do Meia palavra, com agrupamento aproximado em `group.ts`. O
relógio de escrita do Meia palavra passa a aceitar qualquer visão com a mesma forma e é reusado. Página com as telas
comuns de sala e um `GroupList` para a revelação e as junções da anfitriã.

**Tech Stack:** SvelteKit 3, Svelte 5 (runes), TypeScript estrito, `node --test`, PartyServer.

**Spec:** `docs/superpowers/specs/2026-12-21-vai-na-onda-design.md`

## Global Constraints

- Id `vai-na-onda`, rota `vai-na-onda/`, emoji 🌊, cor `blue`, 3–12 pessoas, entra no registro depois do Meia palavra.
- Rodadas `[5, 8, 10, 12]` (padrão 8); segundos `[20, 30, 45, 60]` (padrão 30); resposta até 40 letras.
- Pontos: tamanho do grupo menos 1. Sem resposta: 0, fora dos grupos.
- Módulo, regras e agrupamento não importam Svelte, `$app`, componentes nem JSON (rodam no Worker e no Node).
- Estado JSON puro (sem `undefined`). Copy em português informal, imperativo de "você".
- Cores de categoria: sem `white`, `orange` e `yellow` (amarelo é "A onda").

## Review Focus

- Resposta só com artigo ou pontuação ("o", "!!!"): a limpeza não pode virar chave vazia e juntar todo mundo; resposta vazia é recusada.
- Junção que encadeia: juntar A em B e depois B em C leva todos para C; "Separar" em C devolve cada resposta ao grupo do app.
- Alguém sai depois da revelação: os pontos dele continuam, o grupo continua contando ele (já respondeu).
- Anfitriã junta um grupo nele mesmo ou um grupo que não existe: recusado sem mudar nada.
- Palavras curtas parecidas ("pato"/"gato", "manga"/"manda"): não se juntam sozinhas.

---

### Task 1: Distância de edição compartilhada e relógio de escrita genérico

**Files:**
- Modify: `src/lib/utils/text.ts`, `src/lib/games/meia-palavra/match.ts`, `src/lib/games/meia-palavra/timeline.ts`
- Move: `src/lib/games/meia-palavra/OptionPicker.svelte` → `src/lib/components/OptionPicker.svelte` (e o import em `src/routes/meia-palavra/+page.svelte`)
- Test: `tests/utils/text.test.ts`

**Interfaces:**
- Produces: `editDistance(a: string, b: string): number` (trocar, pôr, tirar, inverter vizinhas) em `#lib/utils/text.ts`.
- Produces: `WritingRoundView` em `meia-palavra/timeline.ts`: `{ phase: string; startedAt: number; turn: number; openedAt: number; answerMs: number; revealedAt: number | null; me: string | null; players: readonly { id: string; left: boolean; sent: boolean }[] }`. `deadlineOf`, `remainingMs`, `answerDuty`, `recordSent`, `canPass` passam a receber `WritingRoundView`.

- [ ] **Step 1:** Teste `editDistance` em `tests/utils/text.test.ts`: `('morango','morangos') === 1`, `('abc','acb') === 1`, `('pato','gato') === 1`, `('', 'abc') === 3`, `('igual','igual') === 0`.
- [ ] **Step 2:** `npm run sala:test` falha (função não existe).
- [ ] **Step 3:** Mover `distance` de `match.ts` para `text.ts` como `editDistance`; `match.ts` importa. Tipar o relógio por `WritingRoundView` (o corpo não muda). Mover `OptionPicker`.
- [ ] **Step 4:** `npm run sala:test` e `npm run check` passam (os testes do Meia palavra não mudam).
- [ ] **Step 5:** Commit `refactor: distância de edição, relógio de escrita e OptionPicker compartilhados`.

### Task 2: Agrupamento

**Files:**
- Create: `src/lib/games/vai-na-onda/group.ts`
- Test: `tests/vai-na-onda/group.test.ts`

**Interfaces:**
- Produces: `answerKey(text: string): string`; `sameAnswer(a: string, b: string): boolean`;
  `groupAnswers(answers: readonly { id: string; text: string }[]): Record<string, string>` (id da pessoa → id do
  grupo, `g-<id de quem chegou primeiro no grupo>`); `groupLabel(texts: readonly string[]): string` (mais escrito por
  `normalizeText`, empate = primeiro).

- [ ] **Step 1:** Testes com a tabela da spec: `morango, Morango!, morangos, o morango` num grupo; `maçã, maca, maçãs` num; `melancia, melansia` num; `pato`/`gato` separados; `manga`/`manda` separados; `água`/`garrafa de água` separados; `answerKey('o') === 'o'` (artigo sozinho fica); transitividade (`abcdefg`, `abcdefh`, `abcdefhh` num grupo só); ids `g-<primeiro>`; `groupLabel(['Morango!','morango','morango'])` = `'morango'`.
- [ ] **Step 2:** `node --test tests/vai-na-onda/group.test.ts` falha.
- [ ] **Step 3:** Chave: `normalizeText`, tira palavras-artigo se sobrar alguma, tira o `s` final de palavra com mais de 3 letras. `sameAnswer`: chaves iguais, ou menor chave ≥ 6 letras e `editDistance ≤ 1` (≤ 2 a partir de 12). `groupAnswers`: union-find na ordem de chegada.
- [ ] **Step 4:** Teste passa.
- [ ] **Step 5:** Commit `feat(vai-na-onda): agrupamento das respostas`.

### Task 3: Tipos, regras e conteúdo

**Files:**
- Create: `src/lib/games/vai-na-onda/types.ts`, `rules.ts`, `logic.ts`, `data.json`
- Test: `tests/vai-na-onda/rules.test.ts`, `tests/vai-na-onda/data.test.ts`

**Interfaces:**
- Produces (types): `VaiNaOndaCategory {id,name,color}`, `VaiNaOndaPrompt {id,category,text}`, `VaiNaOndaData`, `VaiNaOndaRawData`, `VaiNaOndaAnswer {id,text,auto: string | null,group: string | null}`, `VaiNaOndaPlayer {id,name,score,left}`, `VaiNaOndaPhase = 'writing' | 'revealed' | 'end'`, `VaiNaOndaSettings {rounds,seconds}`, `VaiNaOndaState` (campos do `MeiaPalavraState` com `promptId` no lugar de `phraseId`), `VaiNaOndaAction` (`answer{text}`, `close`, `merge{from,into}`, `split{group}`, `skip`, `next`, todos com `turn`), `VaiNaOndaGroupView {id,label,texts,members:{id,name}[],points,wave,joined}`, `VaiNaOndaView` (como `MeiaPalavraView`, com `prompt {text,categoryName,categoryColor}`, `groups: VaiNaOndaGroupView[] | null`, `silent: {id,name}[] | null`).
- Produces (rules): `MIN_PLAYERS = 3`, `MAX_PLAYERS = 12`, `MAX_ANSWER_LENGTH = 40`, `ROUND_OPTIONS`, `DEFAULT_ROUNDS`, `SECONDS_OPTIONS`, `DEFAULT_SECONDS`, `cleanAnswer(raw)`, `roundPoints(answers: readonly {id; group: string | null}[]): Record<string, number>`, `validateVaiNaOndaData(raw): VaiNaOndaData`.
- Produces (logic): `vaiNaOndaData`.

- [ ] **Step 1:** `rules.test.ts`: `roundPoints` com grupos de 3, 2 e 1 dá 2/2/2, 1/1, 0; resposta sem grupo dá 0; `cleanAnswer('  muito   espaço ')`; validação recusa id repetido, categoria sem pergunta, cor `yellow`, texto repetido. `data.test.ts`: 8 categorias, ≥ 25 perguntas em cada, ids kebab-case.
- [ ] **Step 2:** Testes falham.
- [ ] **Step 3:** Implementar e escrever o `data.json` (8 categorias da spec, 25 perguntas cada, com resposta óbvia e quase óbvias; sem pergunta que dependa de saber algo).
- [ ] **Step 4:** Testes passam.
- [ ] **Step 5:** Commit `feat(vai-na-onda): regras e 200 categorias`.

### Task 4: Módulo de sala

**Files:**
- Create: `src/lib/games/vai-na-onda/module.ts`
- Modify: `src/lib/sala/protocol.ts` (`ROOM_GAME_IDS`), `server/modules.ts`, `tests/sala/protocol.test.ts`, `package.json` (`sala:test` com `tests/vai-na-onda/*.test.ts`)
- Test: `tests/vai-na-onda/module.test.ts`

**Interfaces:**
- Consumes: Tasks 1–3; `drawQuestion`/`emptyHistory` de `se-passou/draw.ts`; `CLOSE_GRACE_MS`, `HOST_AWAY_MS`, `deadlineOf` de `meia-palavra/timeline.ts`.
- Produces: `createVaiNaOndaModule(data: VaiNaOndaData): GameModule<VaiNaOndaState, VaiNaOndaAction, VaiNaOndaView, SePassouHistory, VaiNaOndaSettings>`.

- [ ] **Step 1:** Testes (molde de `tests/meia-palavra/module.test.ts`): revela quando todos mandam e no `close` depois do prazo + folga; `answer` vazio ou depois do prazo + folga recusado; na escrita a visão não tem texto alheio nem grupos; na revelação grupos ordenados por tamanho, `wave` só no(s) maior(es) com 2+, `points` = tamanho − 1, `silent` lista quem não mandou; `merge` só da anfitriã na revelação, refaz pontos e marca `joined`; `merge` de grupo nele mesmo ou inexistente recusado; `merge` encadeado e `split` devolvendo ao grupo do app; pontos entram no placar no `next`; última rodada vai para `end`; `skip` troca a pergunta; `leave` com menos de 3 encerra; `parseSettings` recusa opção fora da lista.
- [ ] **Step 2:** Testes falham.
- [ ] **Step 3:** Implementar no molde de `meia-palavra/module.ts`. Na revelação, `groupAnswers` preenche `auto` e `group` de cada resposta. `merge`: respostas com `group === from` vão para `into`. `split`: respostas com `group === g` voltam para `auto`. Registrar no protocolo e no servidor.
- [ ] **Step 4:** `npm run sala:test` e `npm run server:check` passam.
- [ ] **Step 5:** Commit `feat(vai-na-onda): módulo de sala`.

### Task 5: Página, registro e prévia

**Files:**
- Create: `src/routes/vai-na-onda/+page.svelte`, `src/lib/games/vai-na-onda/GroupList.svelte`, `preview.ts`, `Preview.svelte`
- Modify: `src/lib/games/index.ts`, `src/lib/games/previews.ts`, `CLAUDE.md`
- Test: `tests/previews/vai-na-onda.test.ts`

**Interfaces:**
- Consumes: Tasks 1–4; `SalaSession` e telas de `#lib/sala/ui/`.
- Produces: `GroupList` props `{ groups: VaiNaOndaGroupView[]; silent: {id,name}[]; me: string | null; onmerge?: (from: string, into: string) => void; onsplit?: (group: string) => void }` (sem os handlers, sem botões); `VAI_NA_ONDA_PREVIEW` e `vaiNaOndaPreviewScript`.

- [ ] **Step 1:** Teste da prévia: pergunta existe no `data.json` com o mesmo texto e categoria; `groupAnswers` das respostas da prévia junta as duas primeiras e deixa a terceira sozinha; roteiro com volta e instantes fixos.
- [ ] **Step 2:** `npm run previews:test` falha.
- [ ] **Step 3:** Página no molde de `src/routes/meia-palavra/+page.svelte` e do mockup: espera com `OptionPicker` e "1 ponto por pessoa que escrever igual a você."; escrita com `TimerBar`, card da categoria, campo ("O que a galera vai escrever?") e "Já enviaram"; revelação com `GroupList` e placar; fim com `FinalScoreboard`. `GroupList`: "Juntar" marca o grupo (amarelo, "Juntar \"x\" com qual grupo?"), os outros ganham "Juntar aqui", "Cancelar" desmarca; grupo `joined` mostra "Separar". Registro, prévia e CLAUDE.md.
- [ ] **Step 4:** `npm run previews:test && npm run check && npm run build` passam e existe `build/vai-na-onda/index.html`. Partida de 3 abas contra `npm run server:dev`.
- [ ] **Step 5:** Commit `feat(vai-na-onda): página, prévia da home e registro`.
