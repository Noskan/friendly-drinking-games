# Paleta na sala: resultado, ritmo e notas — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Resultado da rodada na opção C, ritmo da revisão escolhido pelo anfitrião (tempo ou na mão) e nota de cada
rodada no resumo final.

**Architecture:** Cada rodada fechada guarda `nextAt` (quando o resultado acaba; `null` = esperando alguém passar). A
fase segue função pura da visão e da hora do servidor (`salaPhaseAt`). A visão só leva notas com a partida acabada.

**Tech Stack:** Svelte 5 (runes), TypeScript, módulo puro no Worker, `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-18-paleta-resultado-design.md`

## Global Constraints

- Regras do `CLAUDE.md`: runes, `#lib/...` com extensão, tokens, `--tap-size`, copy no imperativo de "você".
- O que o servidor importa não importa Svelte, `$app`, `#lib/components` nem JSON. Estado em JSON puro.
- Tempo de revisão: 3000 a 30000 ms, passo 1000, padrão 8000. `manual` padrão `false`. Espera sem anfitrião: 30000 ms.
- `PROTOCOL_VERSION` = 2. `GameModule` e `room.ts` não mudam. Modo sozinho não muda.
- Node 24 (`.nvmrc`). Commits locais na branch `paleta-resultado`, sem push.

## Review Focus

1. Dois celulares (ou dois toques) mandam `next` juntos: passa uma rodada só. Task 1.
2. Anfitrião cai no resultado na mão: outro jogador passa depois de 30s, nunca antes. Task 1.
3. Anfitrião sai de vez no resultado da última rodada na mão: o próximo anfitrião abre o placar. Task 1.
4. "Encerrar partida" no resultado na mão: vai direto para o placar, sem ficar preso no resultado. Task 1.
5. `lock` ou `close` mandados enquanto o resultado espera na mão: recusados. Task 1.

---

### Task 1: Núcleo puro (tipos, calendário, módulo)

**Files:** Modify `src/lib/games/paleta/{types,timeline,module,text}.ts`, `src/lib/sala/protocol.ts`; Test
`tests/paleta/{timeline,module,text}.test.ts`

**Interfaces (Produces):**

- `PaletaSalaSettings` e `PaletaSalaState` ganham `resultMs: number; manual: boolean`; `PaletaSalaView` também.
- `PaletaSalaAction` ganha `{ type: 'next'; round: number }` (`round` = índice da rodada do resultado na tela).
- `PaletaSalaClosed` e `PaletaSalaClosedView` ganham `nextAt: number | null`.
- `PaletaSalaResult` ganha `score: number | null` (null até a partida acabar).
- `PaletaSalaView.open` é null também enquanto o resultado espera na mão.
- `timeline.ts`: `RESULT_MS = { min: 3000, max: 30000, default: 8000 }` (sai `SALA_RESULT_MS`), `HOST_AWAY_MS = 30000`,
  `canPassRound(view, now, { isHost, hostConnected }): boolean`.
- `salaPhaseAt` no resultado: com o tempo, `totalMs = view.resultMs`; na mão, `remainingMs 0`, `totalMs null`.
- `text.ts`: `settingsText(settings, { memorizes, hostName }): string`.

- [x] **Step 1:** Testes que falham:
  - `salaPhaseAt`: resultado dura até `nextAt`; `nextAt: null` segura em `result` para sempre; `nextAt: null` com a
    partida acabada (`totals` não nulo) vai para `summary`.
  - `canPassRound`: anfitrião sempre que `nextAt` é null; outro só sem anfitrião conectado e a partir de
    `closedAt + 30000 + 300`; ninguém com o tempo, nem depois de passado.
  - `parseSettings`: aceita 3000 e 30000, recusa 2000, 31000, 8500, `manual: 1`, campo faltando.
  - `parseAction`: aceita `next` com `round` inteiro.
  - `resultMs` escolhido vale: próxima rodada começa em `closedAt + resultMs`.
  - Na mão: depois de fechar, `open` é null, `isOver` false, `lock`/`close` recusados; `next` do anfitrião em T faz a
    rodada seguinte começar em T; segundo `next` da mesma rodada recusado; `next` de rodada errada recusado.
  - Na mão, outro jogador: recusado em `closedAt + 29999`, aceito em `closedAt + 30000`; quem não joga, nunca.
  - Na mão, última rodada: `isOver` só depois do `next`; com `leave` do anfitrião antes, o `next` do novo anfitrião
    acaba a partida; `finish` acaba na hora.
  - Com o tempo, `next` recusado.
  - Notas: `score` null em todos os resultados durante a partida (e na mão, no resultado da última); no fim, igual a
    `scoreColors` e somando o total.
  - `settingsText`: "5 rodadas · memorizar 5s · pintar 10s · revisão 8s" e "… · Ana passa as rodadas".
- [x] **Step 2:** `npm run paleta:test` → falha nos novos.
- [x] **Step 3:** Implementar; `PROTOCOL_VERSION = 2`.
- [x] **Step 4:** `npm run paleta:test && npm run sala:test && npm run server:check` → tudo passa.

### Task 2: Telas da sala

**Files:** Create `src/lib/games/paleta/{PositionCard,CheckField}.svelte`; Modify
`src/lib/games/paleta/{PaletaSala,Mural,ResultPair,SettingsSummary,RoundRow}.svelte`, `CLAUDE.md`

**Interfaces:**

- `PositionCard { position: number; total: number; score?: number | null }`.
- `CheckField { checked: boolean; label: string; hint: string; onchange: (checked: boolean) => void }`.
- `Mural { mode; item; entries }`, cada entrada com `score: number | null` (null não mostra nota).
- `ResultPair` perde `position` e a versão compacta.
- `SettingsSummary { settings; hostName }`.

- [x] **Step 1:** Componentes e `PaletaSala` conforme a spec; copy exata da tabela "Ritmo".
- [x] **Step 2:** `CLAUDE.md`: peças novas na estrutura e `nextAt`/`next` no texto de jogo de sala com tempo.
- [x] **Step 3:** `npm run check && npm run build && npm run previews:test` → sem erro.
- [x] **Step 4:** Partida real no navegador contra `server:dev`: com o tempo e na mão, Clássico e Brasileirão, 3, 4 e 12
  pessoas, anfitrião que cai, resumo com notas. Celular de 360px e de 375×560.
- [x] **Step 5:** Commit.
