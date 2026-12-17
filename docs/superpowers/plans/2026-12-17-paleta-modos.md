# Paleta: escolha de modo e Brasileirão — plano

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** escolha de modo (Clássico / Brasileirão Série A) e modo Brasileirão jogável de ponta a ponta.

**Architecture:** o Brasileirão é mais um `PaletaModeLogic` (TS puro, testado no Node) com um componente
de desenho `EscudoSwatch`. Estado e página ganham a escolha de modo e o rótulo da rodada.

**Tech Stack:** SvelteKit 3, Svelte 5 runes, TS, `node --test` (Node 24, type stripping).

**Spec:** `docs/superpowers/specs/2026-12-17-paleta-modos-design.md`

## Global Constraints

- Todo comando com `source ~/.nvm/nvm.sh && nvm use >/dev/null &&` (Node 24).
- Arquivos `.ts` puros rodam no Node: só sintaxe apagável, `import type`, extensões `.ts`, JSON com
  `with { type: 'json' }`.
- Regras do CLAUDE.md (runes, tokens, `--ink` sobre qualquer cor, alvos de toque `--tap-size`).
- O sorteio do clássico e o formato do código não mudam (`CODE_VERSION` fica 0).

## Review Focus

1. Mesmo código em dois celulares: mesmo escudo, mesma cor-alvo e mesma posição inicial das barras.
2. Mudar de modo com o slider em 10 rodadas: rodadas ficam dentro do máximo do modo.
3. Mesmo escudo duas vezes na tela (par do resultado, resumo, troca de tela): os dois aparecem certos.
4. Escudo ainda carregando: espaço reservado, sem quebrar o layout.
5. Código com modo desconhecido: erro "código não existe", sem travar.

---

### Task 1: `hexToRgb8` e comando de teste

**Files:** Modify `src/lib/games/paleta/color.ts`, `package.json`. Test `src/lib/games/paleta/color.test.ts`.

- [ ] Teste: `hexToRgb8('#e5050f')` → `[229, 5, 15]`; `hexToRgb8('#00544d')` → `[0, 84, 77]`.
- [ ] Rodar e ver falhar. `npm run paleta:test` (`node --test src/lib/games/paleta/*.test.ts`).
- [ ] Implementar `hexToRgb8(hex: string): Rgb8`. Rodar e ver passar. Commit.

### Task 2: modo Brasileirão

**Files:** Modify `types.ts`, `modes.ts`. Test `src/lib/games/paleta/modes.test.ts`.

**Interfaces — Produces:**
- `PaletaModeId = 'classico' | 'brasileirao'`; `PaletaModeLogic` + `name: string`, `blurb: string`.
- `PaletaRound` + `label?: string`. `EscudoItem { id: string }`.
- `createEscudosMode(options: { id; codeIndex; name; blurb; escudos: readonly Pick<Escudo, 'id' | 'name' | 'target'>[] }): PaletaModeLogic`.
- `brasileiraoMode` (codeIndex 1), `MODES = [classicMode, brasileiraoMode]`.

- [ ] Testes: semente fixa do clássico dá a mesma 1ª cor-alvo e posição de antes (valor fixado antes da
  mudança); `createEscudosMode` com lista de 3: `maxRounds` 3, mesmo rng dá mesmas rodadas, ids sem
  repetir, `target` = `hexToRgb8(escudo.target)`, `label` = nome, `item` = `{ id }`, `starts` com o
  mesmo tamanho; registro: `codeIndex` únicos, `getModeByCodeIndex(1)?.id === 'brasileirao'`,
  `brasileiraoMode.maxRounds === 10`, `timings.showMs === 0`.
- [ ] Ver falhar. Implementar. Ver passar. Commit.

### Task 3: desenho do escudo

**Files:** Create `src/lib/games/paleta/svgIds.ts`, `EscudoSwatch.svelte`. Test `svgIds.test.ts`.

- [ ] Teste `uniqueSvgIds(svg, suffix)`: `id="a"` vira `id="a-s"`, `url(#a)` vira `url(#a-s)`,
  `href="#a"` vira `href="#a-s"`; SVG sem id volta igual; id que é prefixo de outro não estraga o outro.
- [ ] Ver falhar. Implementar. Ver passar.
- [ ] `EscudoSwatch.svelte` (props `SwatchProps`): quadro branco (`big` com borda, raio e sombra como o
  clássico; `mini` sem borda), SVG inline pintado com `color`, ids com sufixo de `$props.id()`, espaço
  vazio enquanto carrega. `<script module>` exporta `preloadEscudos(items: unknown[])` com cache de texto.
- [ ] Commit.

### Task 4: estado e página

**Files:** Modify `game.svelte.ts`, `src/routes/paleta/+page.svelte`.

- [ ] `setMode(id)`: só em `setup-solo`/`setup-code`; prende `rounds` no máximo do modo. `#goHome` não
  volta mais para o clássico.
- [ ] Página: cards de modo (radio) no setup; nome do modo nas telas `created` e `ready`; `swatches` com
  `brasileirao: EscudoSwatch`; rótulo da rodada no ajuste, no resultado e no resumo; carregar os SVGs ao
  montar o plano.
- [ ] `npm run check`, `npm run build`. Prints no Chrome headless: setup com os dois modos, ajuste e
  resultado do Brasileirão (sozinho), resumo, tela do código. Commit.
