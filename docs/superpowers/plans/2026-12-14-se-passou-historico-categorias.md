# Se passou: histórico, partida salva, categorias e mais perguntas — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** o Se passou para de repetir pergunta depois de reload, sobrevive a reload no meio da partida, ganha 8 categorias coloridas sorteadas em rodízio, botão de zerar histórico e ~150 perguntas.

**Architecture:** o sorteio vira função pura (`draw.ts`) que recebe o histórico e devolve o novo; o formato salvo (parse/serialize + acesso tolerante a erro ao storage) fica em `storage.ts`. Os dois não importam JSON, então dá pra testar com Node. A classe `SePassouGame` troca o baralho em memória por esse histórico, lê/grava `localStorage` (histórico) e `sessionStorage` (partida) por getters injetados, e a página só desenha o palco depois do `load()`.

**Tech Stack:** SvelteKit 3, Svelte 5 (runes), TypeScript estrito, adapter-static. Sem dependências novas.

**Spec:** `docs/superpowers/specs/2026-12-14-se-passou-historico-categorias-design.md`

## Global Constraints

- Todas as regras do `CLAUDE.md`: só runes, `#lib/...` com extensão, tokens de `app.css`, sem cor hardcoded fora do `app.css`, alvos ≥ `--tap-size`, texto sempre `--ink`, telas em `.stage` + `{#key}` + `screenIn`/`screenOut`.
- Chaves: histórico em `localStorage` na chave `rodada:se-passou:history`; partida em `sessionStorage` na chave `rodada:se-passou:match`. Os dois JSON levam `"v": 1`.
- Cores novas: `--lime: #B8F28B`, `--tan: #E3C08D`, `--cyan: #7FDBEA`, `--lilac: #C4A1FF`.
- Categorias (id, nome, cor), nesta ordem: `cotidiano` Cotidiano `yellow`; `corpo` Corpo humano `pink`; `natureza` Animais e natureza `lime`; `geografia` Geografia `teal`; `historia` História `tan`; `esporte` Esporte `cyan`; `ciencia` Ciência e espaço `blue`; `cultura` Cultura pop e tecnologia `lilac`.
- Copy fixada: "Já saíram {n} de {total} perguntas." (singular: "Já saiu 1 de {total} perguntas."), botão "Zerar", confirmação "Zerar o histórico? As perguntas que já saíram podem voltar.", chip de recomeço "Recomeçou do zero".
- Node: o shell padrão tem Node 20. Rode tudo com o Node da `.nvmrc`: `source ~/.nvm/nvm.sh && nvm use` antes dos comandos (Node 24 importa `.ts` direto).
- O projeto não tem test runner e não ganha um. Testes de lógica pura são scripts Node descartáveis em `<scratchpad>` (fora do repo), com `node:assert/strict`, importando por caminho absoluto do repo; o resto é `npm run check`, `npm run build` e roteiro manual em `npm run dev`.
- Um commit por task, mensagem no estilo do repo (`feat(se-passou): ...`), terminando com `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Scripts de teste não entram no commit.

## Review Focus

1. **Reload em cada fase** (`question`, `revealed`, `result`, `end`): volta na mesma pergunta, rodada e vidas; em `revealed` a resposta continua visível e a seleção de quem perde vem vazia. (Task 4, roteiro manual)
2. **Sair e voltar**: "←" confirmado (ou sem confirmação, no placar final) descarta a partida e o jogo volta no setup; "←" cancelado não muda nada; gesto de voltar do navegador mantém a partida (retoma, como um reload). (Task 4)
3. **Deploy novo com dados mudados**: id salvo no histórico que não existe mais é descartado e não conta no "Já saíram"; partida salva cuja pergunta sumiu continua com outra pergunta na fase `question`. (Task 3 testa o histórico; Task 4 confere a partida à mão)
4. **Storage indisponível** (modo privado, cota, `setItem` lançando): o jogo funciona só em memória, sem erro na tela. (Task 3)
5. **Tela de 320px com três chips** ("Cultura pop e tecnologia" + "atualizado em…" + "Recomeçou do zero"): chips quebram linha, sem rolagem horizontal. (Task 4)

---

### Task 1: Quatro cores de superfície

**Files:**
- Modify: `src/app.css` (bloco de cores, depois de `--orange`)
- Modify: `src/lib/types.ts`
- Modify: `src/lib/components/Chip.svelte`, `src/lib/components/Card.svelte` (classes de cor)
- Modify: `CLAUDE.md` (tabela de tokens e descrição do Card/Chip)

**Interfaces:**
- Produces: `export type ExtraColor = 'lime' | 'tan' | 'cyan' | 'lilac'` e `SurfaceColor = AccentColor | ExtraColor | 'white'` em `#lib/types.ts`. `Chip` e `Card` aceitam as 4 cores. `AccentColor` e `ButtonVariant` não mudam.

- [ ] **Step 1: Tokens.** Em `app.css`, os 4 valores das Global Constraints, com comentário: cores extras só para superfícies (etiquetas e cards), não são cor de jogo nem de botão.
- [ ] **Step 2: Tipos e componentes.** `ExtraColor` + novo `SurfaceColor` em `types.ts`; em `Chip.svelte` e `Card.svelte`, uma classe por cor nova no mesmo padrão das existentes (`.lime { --chip-bg: var(--lime); }` etc.).
- [ ] **Step 3: CLAUDE.md.** Nova linha na tabela de tokens: `--lime` / `--tan` / `--cyan` / `--lilac` com os hex, uso "cores extras de superfície (etiquetas de categoria, cards); não usar como cor de jogo nem de botão".
- [ ] **Step 4: Verificar.** `npm run check && npm run build`. Esperado: 0 erros, build ok.
- [ ] **Step 5: Commit** `feat: cores lime, tan, cyan e lilac para chips e cards`.

---

### Task 2: Categorias e ids no data.json + etiqueta colorida

**Files:**
- Modify: `src/lib/games/se-passou/types.ts`
- Modify: `src/lib/games/se-passou/logic.ts`
- Modify: `src/lib/games/se-passou/data.json`
- Modify: `src/routes/se-passou/+page.svelte` (só o bloco `.meta` do card da pergunta e seu CSS)

**Interfaces:**
- Consumes: `SurfaceColor` (Task 1).
- Produces, em `types.ts`:
  - `SePassouCategoryColor = Exclude<SurfaceColor, 'white' | 'orange'>`
  - `SePassouCategory { id: string; name: string; color: SePassouCategoryColor }`
  - `SePassouQuestion` ganha `id: string` e `category: string` (id de categoria)
  - `SePassouData { categories: SePassouCategory[]; questions: SePassouQuestion[] }`
  - `SePassouRawData`: igual a `SePassouData`, mas com `color: string` nas categorias (é o que o import do JSON produz)
- Produces, em `logic.ts`:
  - `validateSePassouData(data: SePassouRawData): SePassouData`
  - `getCategory(id: string): SePassouCategory` (lança se não existir; a validação garante que existe)

- [ ] **Step 1: Tipos** conforme Interfaces. Comentário no `id` da pergunta: "Fica salvo no navegador: nunca mude o id de uma pergunta publicada."
- [ ] **Step 2: data.json.** Adicione `categories` (Global Constraints) e `id` + `category` nas 50 perguntas. Ids kebab-case curtos e descritivos (`galgo-velocidade`). Categorias por número de pergunta (ordem atual do arquivo):
  - `cotidiano`: 32, 50
  - `corpo`: 10, 11
  - `natureza`: 1, 33, 34, 49
  - `geografia`: 2, 3, 4, 5, 6, 16, 17, 18, 19, 20, 37, 38, 41
  - `historia`: 12, 24, 25, 26, 27, 29, 35, 46
  - `esporte`: 28, 39, 40, 44, 47, 48
  - `ciencia`: 13, 14, 15, 21, 36
  - `cultura`: 7, 8, 9, 22, 23, 30, 31, 42, 43, 45
- [ ] **Step 3: Validação** em `validateSePassouData`, mensagens no padrão atual (`se-passou/data.json: ...`), além das checagens existentes:
  - `categories` não vazia; ids kebab-case (`/^[a-z0-9]+(-[a-z0-9]+)*$/`) e únicos; `name` não vazio;
  - `color` em `['pink', 'yellow', 'blue', 'teal', 'lime', 'tan', 'cyan', 'lilac']` e sem repetir entre categorias;
  - pergunta: `id` kebab-case e único; `category` existe;
  - toda categoria tem ao menos 1 pergunta.
- [ ] **Step 4: Ver a validação pegar erro.** Uma de cada vez, edite o `data.json`, rode `npm run build` e confira que falha com a mensagem certa; depois desfaça: id repetido; id `Galgo`; `category: "nada"`; `color: "orange"`; duas categorias com a mesma cor; uma categoria sem pergunta.
- [ ] **Step 5: Etiqueta.** No card da pergunta, o `.meta` passa a existir sempre e mostra `<Chip color={category.color}>{category.name}</Chip>` (com `const category = getCategory(question.category)`) e, se houver `asOf`, o chip de data agora **branco**. `.meta` com `flex-wrap: wrap` e `gap: var(--space-2)`.
- [ ] **Step 6: Verificar.** `npm run check && npm run build`; em `npm run dev`, a pergunta mostra a etiqueta na cor da categoria.
- [ ] **Step 7: Commit** `feat(se-passou): categorias com cor e ids nas perguntas`.

---

### Task 3: Sorteio em rodízio e formato salvo (funções puras)

**Files:**
- Create: `src/lib/games/se-passou/draw.ts`
- Create: `src/lib/games/se-passou/storage.ts`
- Test: `<scratchpad>/se-passou-draw.test.mjs`, `<scratchpad>/se-passou-storage.test.mjs`

Nenhum dos dois arquivos importa `data.json` nem `logic.ts` (o Node não importaria o JSON). Podem importar `types.ts` (só tipos) e `#lib/utils/random.ts`.

**Interfaces:**
- Consumes: `SePassouQuestion`, `SePassouPlayer`, `SePassouPhase` (`types.ts`); `shuffle`, `randomInt`, `Rng` (`#lib/utils/random.ts`).
- Produces, em `draw.ts`:
  - `interface SePassouHistory { used: string[]; cycle: string[] }` (`used`: ids na ordem em que saíram; `cycle`: categorias que faltam no rodízio atual)
  - `emptyHistory(): SePassouHistory`
  - `interface DrawResult { question: SePassouQuestion; history: SePassouHistory; restarted: boolean }`
  - `drawQuestion(questions: readonly SePassouQuestion[], history: SePassouHistory, rng?: Rng): DrawResult` (não altera `history`; devolve um novo)
- Produces, em `storage.ts`:
  - `HISTORY_KEY = 'rodada:se-passou:history'`, `MATCH_KEY = 'rodada:se-passou:match'`
  - `type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>`
  - `readItem(storage: KeyValueStorage | undefined, key: string): string | null`, `writeItem(storage, key, value: string): void`, `removeItem(storage, key): void`: qualquer exceção vira `null`/silêncio
  - `parseHistory(raw: string | null, questionIds: ReadonlySet<string>): SePassouHistory` (inválido → vazio; tira ids desconhecidos e repetidos de `used`; `cycle` só com strings)
  - `serializeHistory(history: SePassouHistory): string` (`{"v":1,"used":[...],"cycle":[...]}`)
  - `interface SavedMatch { phase: 'question' | 'revealed' | 'result' | 'end'; players: SePassouPlayer[]; round: number; questionId: string; lastLoserName: string | null }`
  - `parseMatch(raw: string | null, maxLives: number): SavedMatch | null`
  - `serializeMatch(match: SavedMatch): string` (com `"v":1`)

- [ ] **Step 1: Teste do sorteio** em `<scratchpad>/se-passou-draw.test.mjs`. Fixture: categorias `a`, `b`, `c` com 3 perguntas cada (`a1..a3`, `b1..b3`, `c1..c3`); gerador com semente (mulberry32) para reprodutibilidade. Casos:
  - `sem repetir`: 9 sorteios encadeados a partir de `emptyHistory()` → 9 ids distintos, `restarted` sempre `false`.
  - `rodízio`: nesses 9, cada trio (1–3, 4–6, 7–9) tem as 3 categorias.
  - `sem categoria seguida`: 300 sorteios encadeados (com recomeços) → nunca duas perguntas seguidas da mesma categoria. Rodar com 5 sementes.
  - `recomeço`: o 10º sorteio tem `restarted === true`, pergunta diferente da 9ª, e `history.used` = [id da 9ª, id da 10ª].
  - `não altera a entrada`: `structuredClone(history)` antes e `deepEqual` depois.
  - `dados sujos`: `{ used: ['nao-existe'], cycle: ['zzz', 'b'] }` → sorteia uma pergunta de `b`.
  - `categoria esgotada sai do rodízio`: fixture `a` com 1 pergunta e `b` com 3; 4 sorteios → `a1` aparece uma vez só, sem erro.
  - `pergunta única`: lista com 1 pergunta; o 2º sorteio devolve a mesma com `restarted === true`.
- [ ] **Step 2: Rodar e ver falhar.** `source ~/.nvm/nvm.sh && nvm use && node <scratchpad>/se-passou-draw.test.mjs`. Esperado: módulo `draw.ts` não encontrado.
- [ ] **Step 3: Implementar `drawQuestion`.** Algoritmo do spec (seção 2):

  ```
  used = history.used; cycle = history.cycle
  available = questions sem id em used
  restarted = false
  if available vazio:
      restarted = true
      last = último de history.used (se for id conhecido)
      used = last ? [last] : []; cycle = []
      available = questions sem last (se isso esvaziar, todas)
  cycle = cycle filtrado para categorias com pergunta em available
  if cycle vazio:
      cats = categorias de available, sem repetir, na ordem das perguntas
      cycle = shuffle(cats, rng)
      lastCat = categoria da última pergunta de used (se houver)
      if cycle.length > 1 e cycle[0] == lastCat: troca cycle[0] com cycle[1 + randomInt(cycle.length - 1, rng)]
  cat = cycle[0]; cycle = resto
  question = sorteio uniforme entre available da categoria cat
  return { question, history: { used: [...used, question.id], cycle }, restarted }
  ```
- [ ] **Step 4: Rodar e ver passar** (mesmo comando). Esperado: sem saída de erro, exit 0.
- [ ] **Step 5: Teste do formato salvo** em `<scratchpad>/se-passou-storage.test.mjs`:
  - `parseHistory(null, ids)` e `parseHistory('{', ids)` e `parseHistory('{"v":2,"used":[],"cycle":[]}', ids)` → `{ used: [], cycle: [] }`.
  - `parseHistory('{"v":1,"used":["a1","x","a1","b2"],"cycle":["b",3]}', set(a1,b2))` → `{ used: ['a1','b2'], cycle: ['b'] }`.
  - ida e volta: `parseHistory(serializeHistory(h), ids)` deep-equal `h`.
  - `parseMatch` ida e volta com 3 jogadores, fase `revealed`, `lastLoserName: 'Ana'`.
  - `parseMatch` → `null` para: lixo; `v: 2`; fase `setup`; nomes repetidos; `lives: 4` com `maxLives = 3`; `lives: -1`; `round: 0`; `questionId` vazio; `lastLoserName` que não é jogador; menos de 2 jogadores; `eliminatedRound` não inteiro.
  - storage que lança em tudo: `readItem` → `null`; `writeItem` e `removeItem` não lançam; `readItem(undefined, k)` → `null`.
- [ ] **Step 6: Rodar e ver falhar**, implementar `storage.ts`, **rodar e ver passar** (`node <scratchpad>/se-passou-storage.test.mjs`).
- [ ] **Step 7: Verificar.** `npm run check`. Esperado: 0 erros.
- [ ] **Step 8: Commit** `feat(se-passou): sorteio em rodízio de categorias e formato salvo`.

---

### Task 4: Partida e histórico salvos, zerar, recomeço

**Files:**
- Modify: `src/lib/games/se-passou/game.svelte.ts`
- Modify: `src/lib/components/GameHeader.svelte`
- Modify: `src/routes/se-passou/+page.svelte`

**Interfaces:**
- Consumes: `drawQuestion`, `emptyHistory`, `SePassouHistory` (Task 3, `draw.ts`); tudo de `storage.ts` (Task 3); `getCategory`, `sePassouData`, `STARTING_LIVES` (`logic.ts`).
- Produces:
  - `GameHeader`: prop opcional `onleave?: () => void`, chamada quando a saída acontece (confirmada, ou sem precisar confirmar). Cancelar não chama.
  - `SePassouGame`:
    - `constructor(options?: { data?: SePassouData; local?: () => KeyValueStorage | undefined; session?: () => KeyValueStorage | undefined; rng?: Rng })`. Sem `local`/`session`, nada é salvo (só memória).
    - `loaded = $state(false)`, `restarted = $state(false)` (a pergunta na tela veio de um recomeço), `usedCount` (derivado do histórico), `get totalCount(): number`, `category` (`$derived`, `SePassouCategory | undefined` da pergunta atual).
    - `load(): void`, `resetHistory(): void`, `leave(): void`; `start`, `reveal`, `skip`, `select`, `confirmLoss`, `next`, `playAgain`, `changePlayers`, `playerNames` como hoje.

- [ ] **Step 1: GameHeader.** `onleave` conforme Interfaces; o resto do componente não muda.
- [ ] **Step 2: Classe: histórico.** O `#deck` sai. O histórico fica num `$state.raw<SePassouHistory>`; `#draw()` chama `drawQuestion(questions, history, rng)`, guarda o novo histórico, ajusta `restarted` e grava com `writeItem(local, HISTORY_KEY, serializeHistory(...))`. `resetHistory()` volta para `emptyHistory()` e grava. `usedCount` = `used.length` (o `parseHistory` já tirou ids desconhecidos).
- [ ] **Step 3: Classe: partida.** `#saveMatch()` grava `serializeMatch` no `session` ao fim de `start`, `reveal`, `skip`, `confirmLoss` e `next` (com `playAgain` passando por `start`). `changePlayers()` e `leave()` chamam `removeItem(session, MATCH_KEY)`. `selected` não é salvo.
- [ ] **Step 4: Classe: `load()`.** Lê o histórico (`parseHistory` com o set de ids). Lê a partida (`parseMatch(raw, STARTING_LIVES)`); se vier, restaura `players`, `round`, `phase`, `lastLoserName` e a pergunta pelo `questionId`. Pergunta não encontrada: na fase `end` segue sem pergunta; nas outras, sorteia uma nova, fase `question`, e grava. Partida inválida: fica no setup. No fim, `loaded = true`.
- [ ] **Step 5: Página.**
  - `new SePassouGame({ local: () => localStorage, session: () => sessionStorage })`; `onMount` chama `roster.load()` e `game.load()`.
  - O `{#key screen}` inteiro fica dentro de `{#if roster.loaded && game.loaded}` (o `{#if roster.loaded}` atual em volta do `PlayerSetup` sai). Transições do Svelte 5 são locais: o `in:screenIn` não toca quando o bloco nasce junto com o `{#if}`, então a restauração entra sem animação e sem piscar o setup.
  - `GameHeader` recebe `onleave={() => game.leave()}`.
  - Setup, abaixo do `PlayerSetup`, só com `game.usedCount > 0`: linha com o texto "Já saíram…" (Global Constraints) e `<Button variant="white">Zerar</Button>` que chama `game.resetHistory()` se `confirm(...)` com o texto fixado. Layout em linha, quebrando no celular estreito; tokens de espaço do `app.css`.
  - Card da pergunta: a etiqueta usa `game.category`; com `game.restarted`, um `<Chip color="orange">Recomeçou do zero</Chip>` no `.meta`.
- [ ] **Step 6: Verificar.** `npm run check && npm run build`. Esperado: 0 erros, `build/se-passou/index.html` existe.
- [ ] **Step 7: Roteiro manual** em `npm run dev` (celular ou devtools em 320px de largura):
  1. Começar com 3 nomes. Recarregar na pergunta, depois de revelar (resposta visível, ninguém selecionado), no resultado e no placar final: cada um volta onde estava, sem piscar o setup e sem animação de entrada.
  2. "←" e cancelar: nada muda. "←" e confirmar, depois voltar ao jogo: setup. No placar final, "←" (sem confirmação) e voltar: setup.
  3. No meio da partida, gesto/botão de voltar do navegador e avançar: a partida volta.
  4. Aba nova no mesmo navegador: setup com "Já saíram N de 50 perguntas."; "Zerar" e cancelar mantém; confirmar some a linha.
  5. Pular 10 perguntas seguidas: nenhuma categoria duas vezes seguidas, etiquetas nas cores certas.
  6. Em `sessionStorage`, trocar o `questionId` da partida para `"nao-existe"` e recarregar: partida segue com outra pergunta, fase `question`.
  7. Recomeço: construir temporariamente o jogo com `data: { ...sePassouData, questions: sePassouData.questions.slice(0, 3) }`, jogar até a 4ª pergunta: chip "Recomeçou do zero" aparece só nela. Desfazer.
  8. Em 320px, pergunta de `cultura` com `asOf` e chip de recomeço: chips quebram linha, sem rolagem horizontal (pode simular forçando `restarted`).
- [ ] **Step 8: Commit** `feat(se-passou): histórico e partida salvos no navegador`.

---

### Task 5: Mais 102 perguntas

**Files:**
- Modify: `src/lib/games/se-passou/data.json`
- Fontes (fora do repo, para revisão): `<scratchpad>/se-passou-fontes.md`

**Interfaces:**
- Consumes: formato da Task 2.

Meta por categoria (19 cada, 152 no total): `cotidiano` +17, `corpo` +17, `natureza` +15, `ciencia` +14, `esporte` +13, `historia` +11, `cultura` +9, `geografia` +6.

- [ ] **Step 1: Escrever as perguntas**, seguindo o spec (seção 7) e o design original do Se passou:
  - resposta numérica de faixa larga; "dá pra ter uma noção, mas quase ninguém sabe o número exato"; nada que todo mundo sabe de cor;
  - cada resposta conferida numa fonte (busca na web); respostas que mudam com o tempo levam `asOf` com a data da conferência;
  - médias valem se a fonte der o número, com "em média" ou "mais ou menos" no texto; uma pergunta do `cotidiano` no espírito da pipoca (quantidade média de algo do dia a dia), mas não a pipoca;
  - no máximo 6 perguntas começando com "Em que ano" por categoria (`historia` já tem 6: as novas dela usam outro formato);
  - sem pergunta repetindo o fato de outra (ex.: outra altura do Everest).
- [ ] **Step 2: Fontes.** Em `<scratchpad>/se-passou-fontes.md`, uma linha por pergunta nova: `id — resposta — URL`.
- [ ] **Step 3: Conferir distribuição.** `node -e "const d=require('./src/lib/games/se-passou/data.json');const c={};for(const q of d.questions)c[q.category]=(c[q.category]||0)+1;console.log(d.questions.length,c)"`. Esperado: total 152, cada categoria 19.
- [ ] **Step 4: Verificar.** `npm run check && npm run build`. Esperado: 0 erros (a validação da Task 2 pega id repetido, categoria errada etc.).
- [ ] **Step 5: Commit** `feat(se-passou): 102 perguntas novas, 19 por categoria`.
