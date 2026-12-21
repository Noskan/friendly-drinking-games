# Paleta na sala: nota a cada rodada — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** No resultado de cada rodada da sala, mostrar a nota (0 a 1.000) de cada jogador embaixo do nome no mural e a de quem vê no card de posição.

**Architecture:** O módulo do servidor (`closedView`) passa a mandar a nota em todo resultado, não só com a partida acabada; o tipo `PaletaSalaResult.score` deixa de aceitar `null`. A `PaletaSala` deixa de esconder a nota (some o parâmetro `scores`), e `Mural`/`PositionCard` passam a receber a nota sempre.

**Tech Stack:** SvelteKit 3 + Svelte 5 (runes), TypeScript estrito, `node --test` (Node 24).

**Spec:** `docs/superpowers/specs/2026-12-21-paleta-nota-rodada-design.md`

## Global Constraints

- Estado salvo não muda e a visão mantém o formato: **não sobe `PROTOCOL_VERSION`**.
- Total acumulado continua só no fim (`totals` null durante a partida).
- Resumo do fim, jogo sozinho e prévia da home não mudam.
- Card de posição com nota: `{n}º` + `de {total}` + `{nota} de 1.000` (formato que o `PositionCard` já tem para nota não nula). Sem "nessa rodada".
- Nota no mural embaixo do nome (já é o layout do `Mural` quando `score` vem preenchida).
- Rodar `npm run check` e `npm run build` antes de dar por concluído (CLAUDE.md).

## Review Focus

1. Última rodada no modo `manual`, esperando alguém passar: as notas aparecem (antes a visão já tinha, mas a tela escondia). Teste: o de `na mão: a última rodada…` confere notas preenchidas.
2. Quem só olha (`me` null) recebe as notas dos resultados: não é segredo depois que a rodada fecha (a cor certa também já aparece). Coberto pelo teste novo, com `by('z')`.
3. Jogador que saiu antes do fechamento não aparece com nota (continua fora de `results`). Já coberto por `quem travou e saiu antes do fechamento…`.
4. Sala com 12 pessoas e nome comprido: o nome corta com reticências e a nota "1.000" cabe embaixo. Sem teste; conferir no CSS do `Mural` (`.name, .score` já têm `nowrap` + `ellipsis`).
5. Empate: as duas pessoas aparecem com a mesma nota e a mesma posição. Coberto pelo teste novo (nota = `scoreColors(alvo, palpite)` para todos).

---

### Task 1: Servidor manda a nota em todo resultado

**Files:**
- Modify: `src/lib/games/paleta/types.ts` (`PaletaSalaResult.score`)
- Modify: `src/lib/games/paleta/module.ts` (`closedView`)
- Test: `tests/paleta/module.test.ts`

**Interfaces:**
- Produces: `PaletaSalaResult.score: number` (doc: "Nota da rodada (0 a 1000).").

- [ ] **Step 1: Trocar os testes**

Em `tests/paleta/module.test.ts`:
- Substituir o teste `nenhuma nota na visão durante a partida` por `cada resultado traz a nota de todos já durante a partida`:
  ```ts
  const s = lockAll(start(), 0, 12000);
  for (const viewer of ['a', 'z']) {
  	const view = mod.view(s, by(viewer));
  	assert.equal(view.totals, null);
  	const round = view.closed[0];
  	assert.ok(round);
  	assert.equal(round.results.length, 3);
  	for (const r of round.results) assert.equal(r.score, scoreColors(round.target, r.guess));
  }
  ```
- No teste `na mão: a última rodada só acaba a partida quando alguém passa`, trocar
  `assert.ok(waiting.closed.every((c) => c.results.every((r) => r.score === null)));` por
  `assert.ok(waiting.closed.every((c) => c.results.every((r) => r.score === scoreColors(c.target, r.guess))));`

- [ ] **Step 2: Rodar e ver falhar**

Run: `node --test tests/paleta/module.test.ts`
Expected: FAIL nos dois testes acima (`score` vem `null`).

- [ ] **Step 3: Implementar**

- `types.ts`: `score: number`, doc "Nota da rodada (0 a 1000)."
- `module.ts`, `closedView`: devolver `score` sempre; apagar `const over = isOver(s)` e o comentário "Nota só com a partida acabada…".

- [ ] **Step 4: Rodar e ver passar**

Run: `npm run sala:test`
Expected: PASS em tudo (inclui `no fim, cada rodada traz a nota de todos, e elas somam o total`).

- [ ] **Step 5: Commit**

```bash
git add src/lib/games/paleta/types.ts src/lib/games/paleta/module.ts tests/paleta/module.test.ts
git commit -m "feat(paleta): a sala manda a nota de cada rodada já no resultado"
```

### Task 2: Tela de resultado mostra as notas

**Files:**
- Modify: `src/lib/games/paleta/PaletaSala.svelte` (`muralEntries`, snippet `roundResult`, linhas de "Suas rodadas")
- Modify: `src/lib/games/paleta/Mural.svelte` (`entries[].score`)
- Modify: `src/lib/games/paleta/PositionCard.svelte` (`score`)

**Interfaces:**
- Consumes: `PaletaSalaResult.score: number` (Task 1).
- Produces: `Mural` com `entries[].score: number`; `PositionCard` com `score: number` obrigatório.

- [ ] **Step 1: `PaletaSala.svelte`**

- `muralEntries(round: PaletaSalaClosedView)`: sem o parâmetro `scores`; apagar o comentário "A nota já está na visão durante o último resultado; só o resumo mostra."
- `{#snippet roundResult(round: PaletaSalaClosedView)}`: `PositionCard` recebe `score={own.score}`; `Mural` recebe `muralEntries(round)`. Chamadas: `{@render roundResult(result)}` e `{@render roundResult(detail)}`.
- "Suas rodadas": tirar o `{#if own.score !== null}` em volta de `.row-score` (fica sempre).

- [ ] **Step 2: `Mural.svelte` e `PositionCard.svelte`**

- `Mural`: `score: number` em `entries`; tirar o `{#if entry.score !== null}`; comentário do topo: a nota de cada um em toda rodada (sem "No resumo do fim").
- `PositionCard`: `score: number` obrigatório; só o ramo com nota (`de {total}` + `{nota} de 1.000`); apagar o ramo "nessa rodada" e atualizar o comentário do topo.

- [ ] **Step 3: Verificar**

Run: `npm run check && npm run build && npm run sala:test`
Expected: `svelte-check found 0 errors and 0 warnings`, build sem erro, testes PASS.

- [ ] **Step 4: Ver a tela**

Subir `npm run server:dev` e `npm run dev`, abrir a sala do Paleta em duas abas (anfitrião + 1), jogar uma rodada e conferir: nota embaixo de cada nome no mural e "Nº de 2 · nota de 1.000" no card. Derrubar os dois servidores depois.

- [ ] **Step 5: Commit**

```bash
git add src/lib/games/paleta/PaletaSala.svelte src/lib/games/paleta/Mural.svelte src/lib/games/paleta/PositionCard.svelte
git commit -m "feat(paleta): nota de cada um no resultado da rodada"
```

- [ ] **Step 6: Memória**

Atualizar `project-paleta-sala.md` (memória do usuário): em 2026-12-21 a nota da rodada passou a aparecer no resultado de cada rodada (embaixo do nome e no card), porque a galera não olha o resumo; total continua só no fim.
