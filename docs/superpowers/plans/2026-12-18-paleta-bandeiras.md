# Paleta: modo Bandeiras — plano

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** modo Bandeiras do Paleta, com uma cor sorteada por país, sozinho e em sala.

**Architecture:** coleção nova `bandeiras` no pipeline de figuras. Uma entrada de `fontes.json` por país, com
`variants`; o `processar` gera uma figura por cor, todas com o mesmo `group`. O sorteio escolhe grupos e depois uma
figura de cada. O desenho continua no `FiguraSwatch`, com contorno na proporção da bandeira.

**Tech Stack:** SvelteKit 3, Svelte 5 runes, TS, svgo, `node --test` (Node 24).

**Spec:** `docs/superpowers/specs/2026-12-18-paleta-bandeiras-design.md`

## Global Constraints

- Node 24 (`.nvmrc`). `.ts` puros: só sintaxe apagável, `import type`, extensões `.ts`.
- Regras do CLAUDE.md: runes, tokens de `app.css`, textos na forma de "você".
- Escudos e marcas: SVGs e JSONs gerados não mudam.
- Modo: id `bandeiras`, nome "Bandeiras", texto "Pinte a cor que falta na bandeira, de cabeça.", último da lista.
- 50 países, 76 desafios, lista do spec. Nome mostrado: só o país.

## Review Focus

1. Dez rodadas de Bandeiras: dez países diferentes (Task 3).
2. Bandeira esticada (`preserveAspectRatio="none"`, caso do Catar): sai na proporção certa (Task 1).
3. Branco na borda (Japão, França): contorno visível em todos os tamanhos (Task 4, navegador).
4. Nome comprido ("Estados Unidos", "Costa do Marfim") no resumo e no resultado: não quebra o layout (Task 4).
5. Página antiga entrando em sala nova: recebe "O site atualizou", não quebra (Task 3).

---

### Task 1: pipeline com variantes, grupo e proporção

**Files:** Modify `scripts/escudos/{fontes,processar,colecoes,svg}.ts`, `src/lib/games/paleta/validarFiguras.ts`,
`package.json`, `.gitignore`. Test `scripts/escudos/{fontes,colecoes,svg,validar}.test.ts`.

**Interfaces — Produces:**
- `FIGURA_COLLECTIONS = ['escudos', 'marcas', 'bandeiras'] as const`, `FiguraCollection`,
  `isFiguraCollection(value: unknown): value is FiguraCollection`.
- `Figura.group?: string`. Mesmo grupo exige mesmo `name`.
- `Source.variants?: SourceVariant[]` (`{ id; tones; target? }`); `expandSource(source): FiguraSource[]` com
  `{ id, name, group?, tones, target? }`.
- `normalizeSvg` embute o esticamento da raiz com `preserveAspectRatio="none"`.

- [x] Testes: `variants` vira uma figura por cor (`brasil-verde`, grupo `brasil`); fonte comum vira ela mesma, sem
  grupo; recusa `variants` junto de `tones`, lista vazia, id repetido, tom repetido entre cores; grupo com nomes
  diferentes falha; `viewBox` 75x18 com 1400x550 sai 1400x550.
- [x] Ver falhar, implementar, ver passar.
- [x] `escudos:processar` e `marcas:processar` não mudam nada no git. Commit.

### Task 2: curadoria e SVGs

**Files:** Create `scripts/bandeiras/fontes.json`, `scripts/bandeiras/originais/`, `src/lib/games/paleta/bandeiras/`.

- [x] `fontes.json` com a lista do spec. `npm run bandeiras:baixar` e `bandeiras:processar`: 76 prontos, 0 erros.
- [x] Conferir as 76 na folha. Commit.

### Task 3: modo

**Files:** Modify `modes.ts`, `catalog.ts`, `types.ts`, `figuras.ts`, `swatches.ts`, `FiguraSwatch.svelte`,
`src/lib/sala/protocol.ts`. Test `tests/paleta/{modes,module}.test.ts`.

**Interfaces — Consumes:** `Figura.group`, `isFiguraCollection`. **Produces:** `PaletaModeId` com `'bandeiras'`,
`PaletaFiguras.bandeiras`, `PROTOCOL_VERSION = 3` (a 2 já é do resultado novo do Paleta).

- [x] Testes: 10 rodadas dão 10 nomes diferentes em várias sementes; toda cor de um grupo sai em alguma semente;
  `maxRounds` conta grupos; quatro modos na ordem; partida em sala no modo novo.
- [x] Ver falhar, implementar, ver passar. Commit.

### Task 4: contorno e conferência no navegador

**Files:** Create `src/lib/games/paleta/viewBox.ts`. Modify `FiguraSwatch.svelte`. Test `tests/paleta/viewBox.test.ts`.

**Interfaces — Produces:** `viewBoxRatio(svg: string): number | null`.

- [x] Testes: `0 0 1400 550`, separado por vírgula, sem `viewBox`, altura zero; toda bandeira gerada tem proporção.
- [x] Ver falhar, implementar, ver passar.
- [x] Navegador em 360px: escolha, pintar, resultado, resumo e sala com dois celulares. Commit.

### Task 5: documentação e verificação

- [x] `CLAUDE.md`: modo, coleção, scripts, `variants`.
- [x] `check`, `build`, `server:check` e todas as suítes passam. Commit.
