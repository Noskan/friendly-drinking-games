# Home: vitrine com prévia dos jogos — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Home nova: cabeçalho com logo à esquerda, grade "Vitrine" no computador e "Sanfona" no celular, cada jogo com uma prévia animada própria, fundo pontilhado no site todo.

**Architecture:** Cada jogo ganha um roteiro puro (`preview.ts`, testado no Node) e um `Preview.svelte` que o desenha, tocado por um relógio com runes compartilhado. `src/lib/games/previews.ts` liga `GameId → Preview` (só a home importa). A home usa uma marcação só (`GameCard.svelte`) e troca Vitrine/Sanfona por CSS em `min-width: 40rem`; o JS só guarda qual jogo está aberto e quando cada prévia toca.

**Tech Stack:** SvelteKit 3, Svelte 5 (runes), TypeScript estrito, Vite 8, `node --test` (Node 24) para funções puras.

**Spec:** `docs/superpowers/specs/2026-12-18-home-vitrine-design.md`. Mockup aprovado (referência visual e de ritmo): `docs/superpowers/specs/2026-12-18-home-vitrine-mockup.html` (abrir no navegador; botão "Sanfona" + "Celular" é o celular escolhido).

## Global Constraints

- Ler o CLAUDE.md antes de começar. Svelte 5 só com runes (`$props`, `$state`, `$derived`, `$effect`), nada de stores, `onclick` e não `on:click`, `#lib/...` com extensão explícita, links com `resolve`.
- Node: o shell abre no Node 20. Antes de qualquer `npm`/`node`: `source ~/.nvm/nvm.sh && nvm use` (vai para o 24 do `.nvmrc`).
- Executar num worktree (superpowers:using-git-worktrees) a partir da `main`, branch `home-vitrine`: outra sessão está trabalhando na árvore principal. Rodar `npm ci` no worktree.
- Cores só por tokens de `src/app.css`. Texto sempre `--ink`. Nada de gradiente (exceção já existente: `HUE_TRACK` na barra de matiz), blur ou sombra com desfoque.
- Translações e animações dentro de `@media (prefers-reduced-motion: no-preference)`; efeitos de hover dentro de `@media (hover: hover)`. Transições de 150–250ms.
- Breakpoint Vitrine/Sanfona: `40rem` (o que a home já usa).
- Copy exata do cabeçalho: título "Mini games pra jogar com a galera."; descrição "Jogos rápidos pra animar o rolê: perguntas, chutes, blefe e cores. Escolha um e bora."; etiquetas "{n} jogos" ("1 jogo" no singular, n = `games.length`) e "Sem instalar nada".
- Prévias decorativas: `aria-hidden="true"`, nada focável dentro.
- Commits em português no estilo do repo (`feat(home): ...`, `test(previews): ...`, `docs: ...`), terminando com a linha `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Antes de dar uma tarefa por concluída: `npm run check` e `npm run build` sem erros.

## Review Focus

1. Movimento reduzido ligado: prévias paradas no quadro final, sem cascata, sanfona abre/fecha sem animação, hover sem translação.
2. Tela larga com nada aberto na sanfona (ex.: fechou tudo no celular e girou para paisagem larga): todos os cards da Vitrine mostram prévia, nome, descrição e "Jogar"; nada fica escondido.
3. Teclado: no computador, Tab foca o link de cada card e a prévia roda com o foco; o botão da sanfona não é alcançável. No celular, o "Jogar" de um painel fechado não recebe foco nem é lido.
4. Aba escondida e de volta, e mouse saindo do card: a prévia pausa e retoma sem travar; ao sair do hover volta ao quadro final.
5. Celular estreito (320px): a linha fechada (emoji, nome, "3–12 pessoas", seta) não estoura nem quebra o nome no meio.

Cada item tem uma verificação na Task 7 (as da Vitrine também na Task 6).

## Mapa de arquivos

| Arquivo | Responsabilidade |
| --- | --- |
| `src/lib/utils/scene.ts` (novo) | Roteiro genérico de cena em loop: `defineScript`, `stateAt` |
| `src/lib/utils/previewClock.svelte.ts` (novo) | Relógio com runes: tempo decorrido enquanto a prévia toca |
| `src/lib/types.ts` | `PreviewProps` |
| `src/lib/games/<id>/preview.ts` (novo, 4) | Roteiro puro + conteúdo fixo da cena do jogo |
| `src/lib/games/<id>/Preview.svelte` (novo, 4) | Desenho da cena |
| `src/lib/games/previews.ts` (novo) | `Record<GameId, Component<PreviewProps>>` |
| `src/lib/home/GameCard.svelte` (novo) | Card de um jogo nos dois layouts |
| `src/routes/+page.svelte` | Home: cabeçalho, lista, estado da sanfona |
| `src/app.css` | Tokens `--bg-pattern`, `--ease-spring`; fundo do `body` |
| `tests/previews/*.test.ts` (novo) | Testes dos roteiros |
| `package.json` | Script `previews:test` |
| `CLAUDE.md` | Comandos, estrutura, passo novo de jogo, tokens, regras |

---

### Task 1: Roteiro genérico de cena

**Files:**
- Create: `src/lib/utils/scene.ts`
- Create: `tests/previews/scene.test.ts`
- Modify: `package.json` (script)
- Modify: `CLAUDE.md` (seção de comandos/testes)
- Commit também: `docs/superpowers/specs/2026-12-18-home-vitrine-design.md`, `docs/superpowers/specs/2026-12-18-home-vitrine-mockup.html`, este plano e a linha `.superpowers/` do `.gitignore`. Eles existem só como mudanças não commitadas na árvore principal (`/home/lucas/friendly-drinking-games`): copiar para o worktree.

**Interfaces:**
- Produces:
  ```ts
  /** A partir de `at` ms (contados do começo da volta), a cena fica em `state`. */
  export interface Cue<S> { readonly at: number; readonly state: S }
  /** Cena em loop de `cycle` ms; `final` é o quadro parado (resultado). */
  export interface Script<S> { readonly cycle: number; readonly cues: readonly Cue<S>[]; readonly final: S }
  /** Valida e devolve o roteiro. Lança Error se: sem cues, primeiro `at` ≠ 0, `at` não estritamente crescente, algum `at` ≥ `cycle`, `cycle` ≤ 0. */
  export function defineScript<S>(script: Script<S>): Script<S>
  /** Estado no instante `elapsed` (ms desde o play). Dá a volta a cada `cycle`; negativo também dá a volta. */
  export function stateAt<S>(script: Script<S>, elapsed: number): S
  ```

- [ ] **Step 1: Copiar os documentos e commitar**

```bash
for f in docs/superpowers/specs/2026-12-18-home-vitrine-design.md docs/superpowers/specs/2026-12-18-home-vitrine-mockup.html docs/superpowers/plans/2026-12-18-home-vitrine.md; do cp "/home/lucas/friendly-drinking-games/$f" "$f"; done
printf '\n# Mockups e estado das sessões de brainstorm (superpowers)\n.superpowers/\n' >> .gitignore
git add .gitignore docs/superpowers/specs/2026-12-18-home-vitrine-design.md docs/superpowers/specs/2026-12-18-home-vitrine-mockup.html docs/superpowers/plans/2026-12-18-home-vitrine.md
git commit -m "docs: design e plano da home com prévia dos jogos"
```

- [ ] **Step 2: Escrever o teste que falha** — `tests/previews/scene.test.ts`

```ts
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { defineScript, stateAt } from '#lib/utils/scene.ts';

const script = defineScript({
	cycle: 1000,
	cues: [
		{ at: 0, state: 'a' },
		{ at: 300, state: 'b' },
		{ at: 700, state: 'c' }
	],
	final: 'c'
});

test('stateAt: último cue com at <= tempo', () => {
	assert.equal(stateAt(script, 0), 'a');
	assert.equal(stateAt(script, 299), 'a');
	assert.equal(stateAt(script, 300), 'b');
	assert.equal(stateAt(script, 999), 'c');
});

test('stateAt: dá a volta a cada ciclo, inclusive com tempo negativo', () => {
	assert.equal(stateAt(script, 1000), 'a');
	assert.equal(stateAt(script, 2350), 'b');
	assert.equal(stateAt(script, -1), 'c');
});

test('defineScript: recusa roteiros inválidos', () => {
	const ok = { at: 0, state: 1 };
	assert.throws(() => defineScript({ cycle: 100, cues: [], final: 1 }));
	assert.throws(() => defineScript({ cycle: 100, cues: [{ at: 10, state: 1 }], final: 1 }));
	assert.throws(() => defineScript({ cycle: 100, cues: [ok, { at: 50, state: 2 }, { at: 50, state: 3 }], final: 1 }));
	assert.throws(() => defineScript({ cycle: 100, cues: [ok, { at: 100, state: 2 }], final: 1 }));
	assert.throws(() => defineScript({ cycle: 0, cues: [ok], final: 1 }));
});
```

- [ ] **Step 3: Adicionar o script e ver falhar**

Em `package.json`, ao lado de `paleta:test`: `"previews:test": "node --test tests/previews/*.test.ts"`.
Run: `npm run previews:test`
Expected: FAIL (`Cannot find module` para `#lib/utils/scene.ts`).

- [ ] **Step 4: Implementar `defineScript` e `stateAt` em `src/lib/utils/scene.ts`**

Arquivo puro (sem imports de Svelte), comentado em português como `paleta/demo.ts`.

- [ ] **Step 5: Ver passar**

Run: `npm run previews:test && npm run check`
Expected: 3 testes passando; check sem erros.

- [ ] **Step 6: CLAUDE.md**

Na seção de comandos/testes, ao lado de `paleta:test`: `npm run previews:test` (`tests/previews/`), roteiros das prévias da home.

- [ ] **Step 7: Commit**

```bash
git add src/lib/utils/scene.ts tests/previews/scene.test.ts package.json CLAUDE.md
git commit -m "feat(previews): roteiro genérico de cena em loop"
```

---

### Task 2: Relógio das prévias e prévia do Quiz

**Files:**
- Create: `src/lib/utils/previewClock.svelte.ts`
- Modify: `src/lib/types.ts`
- Create: `src/lib/games/quiz/preview.ts`
- Create: `src/lib/games/quiz/Preview.svelte`
- Create: `tests/previews/quiz.test.ts`

**Interfaces:**
- Consumes: `defineScript`, `stateAt`, `Script` (Task 1).
- Produces:
  ```ts
  // src/lib/types.ts
  /** Props de toda prévia da home. */
  export interface PreviewProps {
  	/** Cena rodando em loop; falso = quadro final parado. */
  	playing: boolean;
  }

  // src/lib/utils/previewClock.svelte.ts
  export interface PreviewClock {
  	/** Tocando de fato: `active()` verdadeiro e sem movimento reduzido. */
  	readonly running: boolean;
  	/** ms desde que começou a tocar; 0 quando parado. */
  	readonly elapsed: number;
  }
  /** Chamar na inicialização do componente. */
  export function createPreviewClock(active: () => boolean): PreviewClock

  // src/lib/games/quiz/preview.ts
  export const QUIZ_PREVIEW: {
  	readonly question: 'Qual é a capital da Austrália?';
  	readonly options: readonly ['Sydney', 'Canberra', 'Melbourne'];
  	readonly wrong: 0; // índice em options
  	readonly right: 1;
  };
  export type QuizPreviewPhase = 'blank' | 'idle' | 'press' | 'wrong' | 'reveal' | 'fade';
  export const quizPreviewScript: Script<QuizPreviewPhase>;
  ```
- Padrão que as Tasks 3–5 repetem em cada `Preview.svelte`:
  ```ts
  let { playing }: PreviewProps = $props();
  const clock = createPreviewClock(() => playing);
  const scene = $derived(clock.running ? stateAt(script, clock.elapsed) : script.final);
  ```

- [ ] **Step 1: Escrever o teste que falha** — `tests/previews/quiz.test.ts`

```ts
import assert from 'node:assert/strict';
import { test } from 'node:test';
import quizData from '#lib/games/quiz/data.json' with { type: 'json' };
import { QUIZ_PREVIEW, quizPreviewScript } from '#lib/games/quiz/preview.ts';
import { stateAt } from '#lib/utils/scene.ts';

test('quiz: pergunta e resposta batem com o data.json', () => {
	const q = quizData.questions.find((x) => x.question === QUIZ_PREVIEW.question);
	assert.ok(q, 'pergunta da prévia não existe no data.json');
	assert.equal(QUIZ_PREVIEW.options[QUIZ_PREVIEW.right], q.options[q.answer]);
	assert.notEqual(QUIZ_PREVIEW.options[QUIZ_PREVIEW.wrong], q.options[q.answer]);
	for (const option of QUIZ_PREVIEW.options) assert.ok(q.options.includes(option));
});

test('quiz: roteiro', () => {
	const at = (ms: number) => stateAt(quizPreviewScript, ms);
	assert.equal(quizPreviewScript.cycle, 4800);
	assert.equal(at(0), 'blank');
	assert.equal(at(250), 'idle');
	assert.equal(at(1200), 'press');
	assert.equal(at(1450), 'wrong');
	assert.equal(at(2100), 'reveal');
	assert.equal(at(4400), 'fade');
	assert.equal(at(4800 + 1300), 'press');
	assert.equal(quizPreviewScript.final, 'reveal');
});
```

- [ ] **Step 2: Ver falhar**

Run: `npm run previews:test`
Expected: FAIL no import de `#lib/games/quiz/preview.ts`.

- [ ] **Step 3: Implementar `src/lib/games/quiz/preview.ts`**

Puro, sem importar `data.json` (o teste é quem confere contra os dados). Cues: 0 `blank`, 250 `idle`, 1200 `press`, 1450 `wrong`, 2100 `reveal`, 4400 `fade`; `cycle` 4800; `final` `reveal`.

- [ ] **Step 4: Ver passar**

Run: `npm run previews:test`
Expected: PASS.

- [ ] **Step 5: `PreviewProps` em `src/lib/types.ts` e `createPreviewClock` em `src/lib/utils/previewClock.svelte.ts`**

`running` é derivado de `active()` e `prefersReducedMotion.current` (`svelte/motion`). Um `$effect` roda um loop de `requestAnimationFrame` enquanto `running`, atualizando `elapsed`; ao parar, cancela o frame e zera `elapsed`. Com a aba escondida (`visibilitychange`) o loop pausa e, ao voltar, continua do mesmo `elapsed` (sem salto). Mesmo jeito de loop do `paleta/ModeDemo.svelte`.

- [ ] **Step 6: `src/lib/games/quiz/Preview.svelte`**

Raiz com `aria-hidden="true"`, ocupando a telinha (100% × 100%), medidas em `em`. Visual do mockup (função `quizDemo` e CSS `.demo .q`, `.opts`, `.opt`): pergunta em 700; três alternativas como botõezinhos brancos (`--border-thin`, `--shadow-sm`). Fases:
- `blank` e `fade`: conteúdo com opacidade 0 (transição ~280ms); `idle`: tudo neutro.
- `press`: a alternativa `wrong` afunda (translate 2px, sem sombra).
- `wrong`: ela fica `--orange` com "✗" e treme uma vez (keyframes próprios, só com movimento liberado).
- `reveal` (e `fade`): `wrong` continua laranja e `right` fica `--teal` com "✓".

- [ ] **Step 7: Check e commit**

Run: `npm run check && npm run previews:test`
Expected: sem erros, testes passando. (A prévia aparece na tela na Task 6.)

```bash
git add src/lib/types.ts src/lib/utils/previewClock.svelte.ts src/lib/games/quiz/preview.ts src/lib/games/quiz/Preview.svelte tests/previews/quiz.test.ts
git commit -m "feat(previews): relógio das prévias e prévia do Quiz"
```

---

### Task 3: Prévia do Se passou

**Files:**
- Create: `src/lib/games/se-passou/preview.ts`
- Create: `src/lib/games/se-passou/Preview.svelte`
- Create: `tests/previews/se-passou.test.ts`

**Interfaces:**
- Consumes: `defineScript`, `stateAt`, `Script` (Task 1); `PreviewProps`, `createPreviewClock` (Task 2).
- Produces:
  ```ts
  export const SE_PASSOU_PREVIEW: {
  	readonly question: 'Quantos países tem a África?';
  	readonly answer: 54;
  	/** Topo da escala das barras. */
  	readonly max: 70;
  	readonly guesses: readonly { readonly name: string; readonly value: number }[]; // Ana 20, Bia 35, Caio 48, Duda 60
  };
  export interface SePassouPreviewScene {
  	/** Quantas barras já subiram (0–4). */
  	bars: number;
  	/** Linha da resposta à mostra, última barra laranja com "Passou!". */
  	revealed: boolean;
  	/** Conteúdo apagado (troca de volta). */
  	hidden: boolean;
  }
  export const sePassouPreviewScript: Script<SePassouPreviewScene>;
  ```

- [ ] **Step 1: Escrever o teste que falha** — `tests/previews/se-passou.test.ts`

```ts
import assert from 'node:assert/strict';
import { test } from 'node:test';
import sePassouData from '#lib/games/se-passou/data.json' with { type: 'json' };
import { SE_PASSOU_PREVIEW, sePassouPreviewScript } from '#lib/games/se-passou/preview.ts';
import { stateAt } from '#lib/utils/scene.ts';

test('se passou: resposta bate com o data.json e só o último chute passa', () => {
	const q = sePassouData.questions.find((x) => x.id === 'africa-paises-onu');
	assert.equal(SE_PASSOU_PREVIEW.answer, q?.answer);
	const values = SE_PASSOU_PREVIEW.guesses.map((g) => g.value);
	assert.deepEqual(values, [20, 35, 48, 60]);
	assert.deepEqual(SE_PASSOU_PREVIEW.guesses.map((g) => g.name), ['Ana', 'Bia', 'Caio', 'Duda']);
	assert.ok(values.slice(0, -1).every((v) => v < SE_PASSOU_PREVIEW.answer));
	assert.ok(values.at(-1)! > SE_PASSOU_PREVIEW.answer);
	assert.ok(values.every((v) => v <= SE_PASSOU_PREVIEW.max));
});

test('se passou: roteiro', () => {
	const at = (ms: number) => stateAt(sePassouPreviewScript, ms);
	assert.equal(sePassouPreviewScript.cycle, 5400);
	assert.deepEqual(at(0), { bars: 0, revealed: false, hidden: true });
	assert.deepEqual(at(250), { bars: 0, revealed: false, hidden: false });
	assert.equal(at(400).bars, 1);
	assert.equal(at(1000).bars, 2);
	assert.equal(at(1600).bars, 3);
	assert.deepEqual(at(2200), { bars: 4, revealed: false, hidden: false });
	assert.deepEqual(at(2900), { bars: 4, revealed: true, hidden: false });
	assert.deepEqual(at(5000), { bars: 4, revealed: true, hidden: true });
	assert.deepEqual(sePassouPreviewScript.final, { bars: 4, revealed: true, hidden: false });
});
```

- [ ] **Step 2: Ver falhar**

Run: `npm run previews:test`
Expected: FAIL no import de `#lib/games/se-passou/preview.ts`.

- [ ] **Step 3: Implementar `src/lib/games/se-passou/preview.ts`**

Cues: 0 `{0,false,true}`, 250 `{0,false,false}`, 400 `{1,…}`, 1000 `{2,…}`, 1600 `{3,…}`, 2200 `{4,false,false}`, 2900 `{4,true,false}`, 5000 `{4,true,true}`; `cycle` 5400.

- [ ] **Step 4: Ver passar**

Run: `npm run previews:test`
Expected: PASS.

- [ ] **Step 5: `src/lib/games/se-passou/Preview.svelte`**

Visual do mockup (função `passouDemo`, CSS `.plot`, `.col`, `.bar-v`, `.limit`, `.bust`, `.names`). Pergunta em 700 no topo; área das barras com linha de base (`--border-thin`); quatro barras `--blue` com altura `value / max`, que sobem com `--ease-spring` ao entrar (sem transição ao zerar); embaixo de cada barra o valor (700) e o nome. `revealed`: linha tracejada horizontal na altura de `answer / max` com selo "54"; a última barra vira `--orange`, treme e ganha o selo "Passou!" (`--orange`, `--border-thin`, `--shadow-sm`, entra com mola). `hidden`: opacidade 0.

- [ ] **Step 6: Check e commit**

Run: `npm run check && npm run previews:test`
Expected: sem erros, testes passando.

```bash
git add src/lib/games/se-passou/preview.ts src/lib/games/se-passou/Preview.svelte tests/previews/se-passou.test.ts
git commit -m "feat(previews): prévia do Se passou"
```

---

### Task 4: Prévia do Impostor

**Files:**
- Create: `src/lib/games/impostor/preview.ts`
- Create: `src/lib/games/impostor/Preview.svelte`
- Create: `tests/previews/impostor.test.ts`

**Interfaces:**
- Consumes: Tasks 1 e 2 (mesmo padrão).
- Produces:
  ```ts
  export const IMPOSTOR_PREVIEW: {
  	readonly words: readonly ['Praia', 'Praia', 'Piscina', 'Praia'];
  	/** Índice da carta do impostor (palavra diferente). */
  	readonly odd: 2;
  	readonly caption: 'Todo mundo tem a mesma palavra…';
  	readonly revealCaption: '…menos um.';
  };
  export interface ImpostorPreviewScene {
  	/** Quantas cartas já viraram (0–4). */
  	open: number;
  	/** Carta diferente destacada e legenda de revelação. */
  	reveal: boolean;
  }
  export const impostorPreviewScript: Script<ImpostorPreviewScene>;
  ```

- [ ] **Step 1: Escrever o teste que falha** — `tests/previews/impostor.test.ts`

```ts
import assert from 'node:assert/strict';
import { test } from 'node:test';
import impostorData from '#lib/games/impostor/data.json' with { type: 'json' };
import { IMPOSTOR_PREVIEW, impostorPreviewScript } from '#lib/games/impostor/preview.ts';
import { stateAt } from '#lib/utils/scene.ts';

test('impostor: o par existe no data.json e só uma carta é diferente', () => {
	const { words, odd } = IMPOSTOR_PREVIEW;
	const common = words[odd === 0 ? 1 : 0];
	const fake = words[odd];
	assert.ok(words.every((w, i) => (i === odd ? w !== common : w === common)));
	assert.ok(
		impostorData.pairs.some((p) => (p.a === common && p.b === fake) || (p.a === fake && p.b === common)),
		'par da prévia não existe no data.json'
	);
});

test('impostor: roteiro', () => {
	const at = (ms: number) => stateAt(impostorPreviewScript, ms);
	assert.equal(impostorPreviewScript.cycle, 5600);
	assert.deepEqual(at(0), { open: 0, reveal: false });
	assert.equal(at(500).open, 1);
	assert.equal(at(1000).open, 2);
	assert.equal(at(1500).open, 3);
	assert.deepEqual(at(2000), { open: 4, reveal: false });
	assert.deepEqual(at(2500), { open: 4, reveal: true });
	assert.deepEqual(at(4800), { open: 0, reveal: false });
	assert.deepEqual(impostorPreviewScript.final, { open: 4, reveal: true });
});
```

- [ ] **Step 2: Ver falhar**

Run: `npm run previews:test`
Expected: FAIL no import de `#lib/games/impostor/preview.ts`.

- [ ] **Step 3: Implementar `src/lib/games/impostor/preview.ts`**

Cues: 0 `{0,false}`, 500 `{1,false}`, 1000 `{2,false}`, 1500 `{3,false}`, 2000 `{4,false}`, 2500 `{4,true}`, 4800 `{0,false}`; `cycle` 5600.

- [ ] **Step 4: Ver passar**

Run: `npm run previews:test`
Expected: PASS.

- [ ] **Step 5: `src/lib/games/impostor/Preview.svelte`**

Visual do mockup (função `impostorDemo`, CSS `.cards4`, `.fc`, `.front`, `.back`, `.hl`): legenda em 700 no topo (`caption`, troca para `revealCaption` com `reveal`); quatro cartinhas 3:4 lado a lado com `perspective`, virando em Y com `--ease-spring` (~480ms). Frente `--bg` com "?"; verso `--white` com a palavra. Com `reveal`, a carta `odd` cresce (~1.12), fica `--pink` e treme. Com movimento reduzido o quadro final já mostra as cartas abertas (sem virar).

- [ ] **Step 6: Check e commit**

Run: `npm run check && npm run previews:test`
Expected: sem erros, testes passando.

```bash
git add src/lib/games/impostor/preview.ts src/lib/games/impostor/Preview.svelte tests/previews/impostor.test.ts
git commit -m "feat(previews): prévia do Impostor"
```

---

### Task 5: Prévia do Paleta

**Files:**
- Create: `src/lib/games/paleta/preview.ts`
- Create: `src/lib/games/paleta/Preview.svelte`
- Create: `tests/previews/paleta.test.ts`

**Interfaces:**
- Consumes: `demoHue`, `DEMO_CYCLE_MS`, `HUE_MAX` de `paleta/demo.ts`; `hsvToRgb8`, `rgb8ToCss`, `scoreColors`, `HUE_TRACK` de `paleta/color.ts`; `Hsv` de `paleta/types.ts`; `PreviewProps`, `createPreviewClock` (Task 2). Sem `Script`: a matiz é contínua.
- Produces:
  ```ts
  /** Cor-alvo fixa (azul médio do mockup). */
  export const PALETA_PREVIEW_TARGET: Hsv; // { h: 205, s: 0.72, v: 0.9 }
  /** Onde a barra para: 4° antes da cor certa, para a nota ser realista. */
  export const PALETA_PREVIEW_STOP_HUE: number; // 201
  /** Nota do palpite parado, calculada com scoreColors. */
  export const PALETA_PREVIEW_SCORE: number; // 925
  export const PALETA_PREVIEW_CYCLE: number; // = DEMO_CYCLE_MS
  export interface PaletaPreviewScene { hue: number; atStop: boolean }
  /** Matiz da barra (demoHue mirando o ponto de parada); atStop quando |hue − parada| < 0.5. */
  export function paletaPreviewAt(elapsed: number): PaletaPreviewScene;
  export const PALETA_PREVIEW_FINAL: PaletaPreviewScene; // { hue: 201, atStop: true }
  ```

- [ ] **Step 1: Escrever o teste que falha** — `tests/previews/paleta.test.ts`

```ts
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hsvToRgb8, scoreColors } from '#lib/games/paleta/color.ts';
import {
	PALETA_PREVIEW_CYCLE,
	PALETA_PREVIEW_FINAL,
	PALETA_PREVIEW_SCORE,
	PALETA_PREVIEW_STOP_HUE,
	PALETA_PREVIEW_TARGET,
	paletaPreviewAt
} from '#lib/games/paleta/preview.ts';

test('paleta: nota realista, calculada de verdade', () => {
	const guess = hsvToRgb8({ ...PALETA_PREVIEW_TARGET, h: PALETA_PREVIEW_STOP_HUE });
	assert.equal(PALETA_PREVIEW_SCORE, scoreColors(hsvToRgb8(PALETA_PREVIEW_TARGET), guess));
	assert.equal(PALETA_PREVIEW_SCORE, 925);
});

test('paleta: barra começa longe, para no ponto e dá a volta', () => {
	assert.equal(paletaPreviewAt(0).atStop, false);
	assert.deepEqual(paletaPreviewAt(1900), { hue: PALETA_PREVIEW_STOP_HUE, atStop: true });
	assert.equal(paletaPreviewAt(3000).atStop, false);
	assert.deepEqual(paletaPreviewAt(PALETA_PREVIEW_CYCLE + 1900), paletaPreviewAt(1900));
	assert.deepEqual(PALETA_PREVIEW_FINAL, { hue: PALETA_PREVIEW_STOP_HUE, atStop: true });
});
```

- [ ] **Step 2: Ver falhar**

Run: `npm run previews:test`
Expected: FAIL no import de `#lib/games/paleta/preview.ts`.

- [ ] **Step 3: Implementar `src/lib/games/paleta/preview.ts`**

`paletaPreviewAt` = `demoHue(elapsed, PALETA_PREVIEW_STOP_HUE)` + teste de proximidade. O arquivo também precisa passar em `npm run paleta:test` (nada muda em `demo.ts`).

- [ ] **Step 4: Ver passar**

Run: `npm run previews:test && npm run paleta:test`
Expected: PASS nos dois.

- [ ] **Step 5: `src/lib/games/paleta/Preview.svelte`**

Visual do mockup (função `paletaDemo`, CSS `.sws`, `.sw`, `.score`, `.track`, `.knob`): duas cores grandes lado a lado, cada uma com metade da largura e ~3.9em de altura (`--border-thin`), legendas "Alvo" e "Você" embaixo (700, pequenas; a legenda não pode encolher a cor). Alvo = `PALETA_PREVIEW_TARGET`; Você = mesma saturação e brilho com a `hue` da cena (cores via `rgb8ToCss(hsvToRgb8(...))` em `style:`). Selo da nota (`PALETA_PREVIEW_SCORE`, `--teal`, `--border-thin`, `--shadow-sm`) sobre o canto do "Você", entrando com mola quando `atStop`. Embaixo, a barra `HUE_TRACK` com o botão branco redondo em `hue / HUE_MAX`, igual à do `ModeDemo`.

- [ ] **Step 6: Check e commit**

Run: `npm run check && npm run previews:test`
Expected: sem erros, testes passando.

```bash
git add src/lib/games/paleta/preview.ts src/lib/games/paleta/Preview.svelte tests/previews/paleta.test.ts
git commit -m "feat(previews): prévia do Paleta"
```

---

### Task 6: Home no computador (Vitrine), cabeçalho, tokens e registro

**Files:**
- Create: `src/lib/games/previews.ts`
- Create: `src/lib/home/GameCard.svelte`
- Modify: `src/routes/+page.svelte` (reescrita)
- Modify: `src/app.css`
- Modify: `CLAUDE.md`

**Interfaces:**
- Consumes: os quatro `Preview.svelte` (Tasks 2–5), `PreviewProps`, `GameInfo`/`GameId`/`games`/`formatPlayerRange` de `games/index.ts`, `Chip`.
- Produces:
  ```ts
  // src/lib/games/previews.ts — só a home importa
  export const previews: Record<GameId, Component<PreviewProps>>;

  // src/lib/home/GameCard.svelte
  export type PlayMode = 'hover' | 'visible' | 'open'; // exportado de <script module>
  interface Props {
  	game: GameInfo;
  	/** Componente da prévia (de previews.ts). */
  	preview: Component<PreviewProps>;
  	/** Posição na lista: atraso da entrada em cascata. */
  	index: number;
  	/** Sanfona: este jogo está aberto. Na Vitrine não muda nada. */
  	open: boolean;
  	/** Sanfona: toque na linha do jogo. */
  	ontoggle: () => void;
  	/** hover: toca com hover/foco · visible: enquanto visível · open: aberto e visível (Sanfona). */
  	playMode: PlayMode;
  }
  ```

- [ ] **Step 1: Tokens e fundo em `src/app.css`**

- `--ease-spring: cubic-bezier(0.34, 1.56, 0.64, 1);`
- `--bg-pattern`: SVG em data URI, 22×22, um círculo em (2,2) de raio 1.4, `fill='%23111'` e `fill-opacity='.2'` (o mesmo do mockup, classe `.A .home`).
- `body`: `background-color: var(--bg); background-image: var(--bg-pattern);`.
- Atualizar o comentário do topo (o padrão é SVG, não gradiente).

- [ ] **Step 2: `src/lib/games/previews.ts`**

Mapa tipado com os quatro jogos. Confirmar que o tipo pega jogo faltando: comentar a entrada do `paleta`, rodar `npm run check` (Expected: erro de propriedade faltando em `Record<GameId, …>`), descomentar.

- [ ] **Step 3: `src/lib/home/GameCard.svelte` (marcação dos dois layouts, CSS da Vitrine)**

Marcação de um `<li class="game {cor}">`, nesta ordem:
1. `<button class="toggle" aria-expanded={open} aria-controls="game-{id}-panel" onclick={ontoggle}>` com emoji, nome, `Chip` de pessoas e a seta. Só aparece na Sanfona (Task 7); aqui fica `display: none`.
2. `<div class="head">` com emoji (quadrado branco) e `Chip` de pessoas. Só na Vitrine.
3. `<div class="panel" id="game-{id}-panel">` com: `.screen` (telinha branca, `--border-thin`, `--radius-sm`, ~9rem de altura, `padding` ~0.7rem, `font-size` 0.875rem) contendo `<Preview {playing} />`; `<h3 class="name">` (só Vitrine); `<p class="desc" id="game-{id}-description">`; `<a class="play" href={resolve(game.route)} aria-label="Jogar {nome}" aria-describedby="game-{id}-description">Jogar <span class="arrow" aria-hidden="true">→</span></a>`.

Na Vitrine o `<a class="play">` tem cara de `Button` branco e um `::after` absoluto cobrindo o `<li>` (`position: relative`): o card inteiro é o link, sem interativo dentro de interativo. Hover (dentro de `@media (min-width: 40rem)`): `@media (hover: hover)` sombra `--shadow-lg`; com movimento liberado, card `translate(-2px, -2px)`, emoji `rotate(-12deg) scale(1.12)` e seta `translateX(6px)`, tudo com `--ease-spring` (~240ms). Pressionado: sem sombra e `translate(4px, 4px)` (padrão atual da home). Entrada: `animation` de subida com mola (~650ms, de `opacity: 0; translate: 0 32px`), `animation-delay: calc(var(--i) * 70ms)`, só com movimento liberado.

Quando toca: estado `hovered` (`onpointerenter`/`onpointerleave`, e `onfocusin`/`onfocusout` no `<li>`) e `visible` (attachment com `IntersectionObserver`, `threshold` 0.25). `playing = playMode === 'hover' ? hovered : playMode === 'visible' ? visible : open && visible`.

- [ ] **Step 4: Reescrever `src/routes/+page.svelte`**

- Cabeçalho `<header>`: `<h1>` com a logo (mesmo `img`, `fetchpriority="high"`), `<p class="title">` com o título, `<p>` com a descrição, e os dois `Chip` (copy em Global Constraints). Vitrine: grade `auto 1fr`, logo com ~15rem à esquerda, título ~`--text-2xl` ou maior (mockup: 2.5rem).
- Seção `aria-labelledby` com `<h2>Escolha o jogo</h2>` e `<ul>` de `GameCard` + vagas "Em breve" até 6 (a lógica `GRID_SLOTS` de hoje, com 🔒 e borda tracejada).
- Estado: `let openId = $state<GameId | null>(games[0].id)`; `ontoggle` alterna entre o id e `null`. `playMode` derivado de `new MediaQuery('(min-width: 40rem)')` e `new MediaQuery('(hover: hover)')` (de `svelte/reactivity`): estreito → `'open'`; largo com hover → `'hover'`; largo sem hover → `'visible'`.
- Grade de 3 colunas com linhas de mesma altura no ≥ 40rem (tamanhos finos no mockup).

- [ ] **Step 5: Verificar no navegador (computador)**

Run: `npm run check && npm run build`, depois `npm run dev`; abrir a home numa janela larga.
Expected, comparando com o mockup em "Computador":
- cabeçalho com logo à esquerda, copy exata, "4 jogos";
- fundo pontilhado na home e numa página de jogo (ex.: `/quiz/`), texto legível;
- cada card parado mostra o quadro final da prévia; com hover a cena roda em loop desde o começo; ao sair volta ao quadro final;
- Tab foca cada card (contorno visível) e a prévia roda com o foco; o botão da sanfona não recebe foco;
- clicar em qualquer ponto do card abre o jogo;
- DevTools > Rendering > `prefers-reduced-motion: reduce`, recarregar: sem cascata, sem translação no hover, prévias paradas no quadro final;
- trocar de aba durante uma prévia e voltar: continua sem travar.

- [ ] **Step 6: CLAUDE.md**

- Estrutura: `utils/scene.ts`, `utils/previewClock.svelte.ts`, `games/previews.ts`, `games/<id>/preview.ts` + `Preview.svelte`, `home/GameCard.svelte`, `tests/previews/`.
- "Como adicionar um jogo novo": passo novo **Prévia da home**: `preview.ts` com o roteiro (`defineScript`) e o conteúdo fixo e curto tirado do `data.json`; teste em `tests/previews/` que confere o conteúdo contra o `data.json`; `Preview.svelte` com `PreviewProps`, `createPreviewClock` e quadro final informativo; entrada em `games/previews.ts` (o `npm run check` falha sem ela). Regras: `aria-hidden`, medidas em `em`, parada com movimento reduzido, `--teal` acerto e `--orange` erro.
- Design/tokens: `--bg-pattern` (fundo pontilhado do `body`, SVG; não é gradiente) e `--ease-spring` (mola: hover dos cards da home, prévias, sanfona). Tirar da regra de gradiente qualquer menção que conflite com o padrão em SVG.

- [ ] **Step 7: Commit**

```bash
git add src/app.css src/lib/games/previews.ts src/lib/home/GameCard.svelte src/routes/+page.svelte CLAUDE.md
git commit -m "feat(home): vitrine com prévia dos jogos e cabeçalho novo"
```

---

### Task 7: Sanfona no celular

**Files:**
- Modify: `src/lib/home/GameCard.svelte`
- Modify: `src/routes/+page.svelte`
- Modify: `CLAUDE.md`

**Interfaces:**
- Consumes: `GameCard` e o estado `openId` (Task 6). Nenhuma interface nova.

- [ ] **Step 1: CSS da Sanfona em `GameCard.svelte` (< 40rem)**

- `.head` e `.name` somem (`display: none`); `.toggle` aparece: linha inteira, altura ≥ `--tap-size`, emoji ~2.5rem, nome (700, ~1.35rem, `min-width: 0`, sem quebrar no meio da palavra), `Chip`, seta à direita (chevron com borda de 3px girado; abre girando com `--ease-spring`).
- `.panel` fechado: `grid-template-rows: 0fr`, filho com `overflow: hidden` e `min-height: 0`, conteúdo com opacidade 0 e `visibility: hidden`. Aberto: `1fr`, opacidade 1, `visible`. Transição ~220ms `ease-out` na altura e na opacidade; no fechamento, `visibility` só troca ao fim (`transition: visibility 0s linear 220ms`). Transições só com movimento liberado.
- Aberto: telinha ~8.75rem de altura, descrição, e o `.play` com cara de `Button` branco `block` (sem o `::after` que cobre o card).
- No ≥ 40rem nada disso vale: `.panel` sempre visível, mesmo com `open` falso.

- [ ] **Step 2: Cabeçalho e "Em breve" no celular, em `+page.svelte`**

- Cabeçalho: logo ~7rem ao lado do título (~1.45rem); descrição e etiquetas embaixo, na largura toda.
- `<h2>Escolha o jogo</h2>` fica `visually-hidden` (classe global) no celular.
- Vagas "Em breve": só a primeira aparece, como uma linha tracejada (🔒 + "Em breve"), e só se houver vaga.

- [ ] **Step 3: Verificar no navegador (celular)**

Run: `npm run check && npm run build`, depois `npm run dev`; DevTools no modo dispositivo, 390px e depois 320px.
Expected, comparando com o mockup em "Celular" + "Sanfona":
- Quiz aberto ao carregar, com a prévia rodando; os outros fechados numa linha cada;
- tocar em outro jogo abre ele e fecha o Quiz, com transição suave da altura; tocar no aberto fecha; tudo fechado é possível;
- tocar dentro da prévia ou da descrição não fecha; "Jogar" abre o jogo;
- leitor de tela (ou árvore de acessibilidade do DevTools): botão com `aria-expanded` certo; o "Jogar" de um painel fechado não é focável nem lido;
- 320px: linha fechada sem estourar e sem quebrar o nome no meio;
- com `prefers-reduced-motion: reduce`: abre e fecha sem animação, prévia parada no quadro final;
- fechar tudo no celular e alargar a janela para ≥ 40rem: Vitrine completa, nenhum card escondido;
- a home inteira cabe em cerca de 1,4 tela com um jogo aberto.

- [ ] **Step 4: Rodar tudo**

Run: `npm run check && npm run build && npm run previews:test && npm run paleta:test && ls build/index.html`
Expected: tudo sem erro; `build/index.html` existe.

- [ ] **Step 5: CLAUDE.md**

Em Design, uma linha sobre a home: Vitrine (≥ 40rem, prévia no hover) e Sanfona (< 40rem, um jogo aberto por vez, tocar no aberto fecha), mesma marcação trocada por CSS.

- [ ] **Step 6: Commit**

```bash
git add src/lib/home/GameCard.svelte src/routes/+page.svelte CLAUDE.md
git commit -m "feat(home): sanfona no celular"
```

---

## Ao terminar

Antes de mesclar a `home-vitrine` na `main`, apagar da árvore principal as cópias não commitadas que vieram junto na Task 1 (spec, mockup, este plano e a mudança do `.gitignore`). Senão o merge recusa sobrescrever arquivos não rastreados. Os outros arquivos não rastreados da árvore principal (`2026-12-17-paleta*.md`, `2026-12-18-salas-chutometro-design.md`) não são desta tarefa: não mexer.
