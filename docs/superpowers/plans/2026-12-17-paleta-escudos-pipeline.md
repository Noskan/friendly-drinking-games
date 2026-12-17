# Pipeline de escudos (Paleta) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Scripts que baixam escudos SVG do Wikimedia Commons, trocam a cor-alvo por `currentColor` e geram os assets e metadados do futuro modo Escudos do Paleta, com uma folha de conferência visual.

**Architecture:** Funções puras e testadas em `scripts/escudos/` (cores, SVG, Commons, fontes, folha) e dois CLIs finos (`baixar.ts`, `processar.ts`) que as encadeiam. A saída vai para `src/lib/games/paleta/escudos/`, com um `validar.ts` puro compartilhado entre o script e o jogo. Os originais e a saída ficam versionados; a folha é gerada e ignorada.

**Tech Stack:** Node 24 (type stripping, `node:test`, `fetch`, `node:crypto`), SVGO 4, Vite `import.meta.glob`, SvelteKit (só para `npm run check`/`build`).

**Spec:** `docs/superpowers/specs/2026-12-17-paleta-escudos-pipeline-design.md`

## Global Constraints

- Todo comando que usa Node começa com `source ~/.nvm/nvm.sh && nvm use >/dev/null &&` (o shell padrão é Node 20; o projeto usa 24 via `.nvmrc`).
- Trabalhar só em `/home/lucas/friendly-drinking-games/.claude/worktrees/paleta-escudos`, branch `worktree-paleta-escudos`. Nada de push; nada na `main`.
- Única dependência nova: `svgo` `^4` como devDependency.
- Scripts `.ts` rodam direto no Node: só sintaxe apagável (sem `enum`, `namespace`, parameter properties), `import type` para tipos, imports com extensão `.ts`.
- Testes com `node --test` (sem framework novo). `scripts/` não entra no `npm run check`; os testes cobrem o comportamento.
- Identificadores e chaves JSON em inglês; comentários, mensagens de erro e textos em português (convenção do repo).
- Requisições HTTP com o header `User-Agent: escudos-script/1.0` (genérico: nada do usuário nem do projeto).
- Valores fixos: cor é cromática se o croma CIELAB (C*ab, D65) for `>= 10`; dois hex são o mesmo tom se o ΔE2000 for `< 2.3`; hex sempre `#rrggbb` minúsculo; clube fica `excluded` se o maior grupo cromático tiver menos de `10%` da área opaca.
- Commits terminam com a linha `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

- Mesmo tom escrito de jeitos diferentes (`red`, `#F00`, `rgb(...)`, maiúsculas, `style="fill:..."`, classe em `<style>`): tudo vira o mesmo hex e é trocado. Teste "normaliza notações" na Task 2.
- Vários escudos inline na mesma página (a folha; depois "Era essa / Você fez"): ids de `clipPath`/`defs` colidiriam e um escudo usaria o recorte de outro. `prefixIds` por escudo; teste "prefixa ids" na Task 2.
- Cor-alvo só em `stroke` ou herdada de um `<g>`: também é trocada. Teste "troca alvo em fill, stroke e grupo" na Task 2.
- Tom quase igual ao alvo esquecido em `tones` (o designer usou `#e30613` e `#e20714`): sobraria um pedaço da cor certa à mostra. `forgottenTones` (teste na Task 1) faz o `processar` marcar `erro`.
- Curadoria muda e o `processar` roda de novo (clube passa a `excluded`): o SVG velho não pode ficar na pasta de saída. O `processar` apaga os `.svg` antes de gerar; verificação na Task 5.

---

### Task 1: Cores

**Files:**
- Create: `scripts/escudos/cores.ts`
- Test: `scripts/escudos/cores.test.ts`
- Modify: `package.json` (script `"escudos:test": "node --test scripts/escudos/*.test.ts"`)

**Interfaces:**
- Produces:
  - `MIN_CHROMA = 10`, `SAME_TONE = 2.3`
  - `normalizeHex(value: string): string | null`: `#rgb`/`#rrggbb` em qualquer caixa vira `#rrggbb` minúsculo; o resto vira `null`
  - `toLab(hex: string): Lab` (`Lab = { L: number; a: number; b: number }`): sRGB, depois linear, depois XYZ, depois CIELAB com branco D65
  - `deltaE2000(x: Lab, y: Lab): number` (CIEDE2000, Sharma 2005) e `colorDistance(a: string, b: string): number` = `deltaE2000(toLab(a), toLab(b))`
  - `isChromatic(hex: string): boolean`: `Math.hypot(a, b) >= MIN_CHROMA`
  - `groupTones(colors: string[], threshold = SAME_TONE): string[][]`: ligação simples; grupos na ordem da primeira aparição
  - `forgottenTones(colors: string[], tones: string[]): string[]`: cores fora de `tones` a menos de `SAME_TONE` de algum tom

- [ ] **Step 1: Escrever os testes**

```ts
test('normalizeHex', () => {
	assert.equal(normalizeHex('#F00'), '#ff0000');
	assert.equal(normalizeHex('#E30613'), '#e30613');
	assert.equal(normalizeHex('red'), null);
	assert.equal(normalizeHex('#12345'), null);
});
test('toLab', () => {
	near(toLab('#ffffff'), { L: 100, a: 0, b: 0 }, 1e-2);
	near(toLab('#ff0000'), { L: 53.2408, a: 80.0925, b: 67.2032 }, 1e-2);
});
test('deltaE2000 (pares de Sharma)', () => {
	assert.ok(Math.abs(deltaE2000({ L: 50, a: 2.6772, b: -79.7751 }, { L: 50, a: 0, b: -82.7485 }) - 2.0425) < 1e-4);
	assert.ok(Math.abs(deltaE2000({ L: 50, a: 2.5, b: 0 }, { L: 73, a: 25, b: -18 }) - 27.1492) < 1e-4);
});
test('isChromatic', () => {
	assert.equal(isChromatic('#e30613'), true);
	for (const c of ['#ffffff', '#111111', '#808080']) assert.equal(isChromatic(c), false);
});
test('groupTones', () => {
	assert.deepEqual(groupTones(['#e30613', '#ffffff', '#e20714']), [['#e30613', '#e20714'], ['#ffffff']]);
});
test('forgottenTones', () => {
	assert.deepEqual(forgottenTones(['#e30613', '#e20714', '#ffffff'], ['#e30613']), ['#e20714']);
});
```

(`near` é um helper local do teste que compara L, a e b com tolerância.)

- [ ] **Step 2: Rodar e ver falhar**: `npm run escudos:test`. Esperado: FAIL (módulo não existe).
- [ ] **Step 3: Implementar `cores.ts`** com as assinaturas acima.
- [ ] **Step 4: Rodar e ver passar**: `npm run escudos:test`. Esperado: 6 testes, 0 falhas.
- [ ] **Step 5: Commit**: `feat(escudos): funções de cor (CIELAB, ΔE2000, agrupamento de tons)`

### Task 2: SVG

**Files:**
- Modify: `package.json`, `package-lock.json` (`npm i -D svgo@^4`)
- Create: `scripts/escudos/svg.ts`
- Test: `scripts/escudos/svg.test.ts`

**Interfaces:**
- Consumes: `normalizeHex` (Task 1)
- Produces:
  - `normalizeSvg(svg: string, idPrefix: string): string`: SVGO `preset-default` com `convertColors` em `{ names2hex: true, rgb2hex: true, convertCase: 'lower', shorthex: false, shortname: false, currentColor: false }`, mais os plugins `convertStyleToAttrs`, `removeDimensions` e `prefixIds` (`{ prefix: idPrefix, delim: '-' }`). Depois do SVGO, expande os `#rgb` que sobrarem com `normalizeHex`. Confira os nomes dos parâmetros nos tipos de `node_modules/svgo` antes de escrever.
  - `rejectionReason(svg: string): string | null`: em SVG já normalizado, retorna `tem <tag>` se existir `linearGradient`, `radialGradient`, `pattern`, `filter`, `mask`, `image` ou `style` (CSS que o SVGO não conseguiu converter), e `pinta com url(...)` se `fill`/`stroke` usar `url(`. `clip-path="url(...)"` é permitido.
  - `listColors(svg: string): string[]`: hex únicos de atributos `fill`/`stroke` e de declarações `fill:`/`stroke:` em `style`, na ordem da primeira aparição; ignora `none`, `currentColor` e `url(...)`.
  - `applyTarget(svg: string, tones: string[]): string`: troca por `currentColor` todo `fill`/`stroke` (atributo e `style`) cujo hex normalizado está em `tones`. Lança `Error('nenhum dos tons <tones> aparece no SVG')` se não trocar nada.

- [ ] **Step 1: Escrever os testes**

```ts
test('normaliza notações', () => {
	const input = `<svg width="100" height="100" viewBox="0 0 10 10"><style>.a{fill:red}</style>
		<rect class="a" width="5" height="5"/>
		<circle cx="7" cy="7" r="2" fill="#F00" stroke="rgb(0,0,255)"/>
		<path d="M0 0h1v1z" style="fill:#E30613"/></svg>`;
	const out = normalizeSvg(input, 'x');
	assert.deepEqual(listColors(out).sort(), ['#0000ff', '#e30613', '#ff0000']);
	assert.doesNotMatch(out, /width="100"/);
	assert.equal(rejectionReason(out), null);
});
test('prefixa ids', () => {
	const input = `<svg viewBox="0 0 10 10"><clipPath id="a"><rect width="5" height="5"/></clipPath>
		<rect clip-path="url(#a)" width="10" height="10" fill="#ff0000"/></svg>`;
	const inter = normalizeSvg(input, 'inter');
	const gremio = normalizeSvg(input, 'gremio');
	assert.match(inter, /id="inter-/);
	assert.match(gremio, /id="gremio-/);
	assert.equal(rejectionReason(inter), null);
});
test('recusa gradiente', () => {
	const input = `<svg viewBox="0 0 10 10"><linearGradient id="g"><stop offset="0" stop-color="#f00"/>
		<stop offset="1" stop-color="#00f"/></linearGradient><rect width="10" height="10" fill="url(#g)"/></svg>`;
	assert.match(rejectionReason(normalizeSvg(input, 'x')) ?? '', /linearGradient|url/);
});
test('troca alvo em fill, stroke e grupo', () => {
	const input = `<svg viewBox="0 0 10 10"><g fill="#ff0000"><rect width="5" height="5"/>
		<rect x="5" width="5" height="5"/></g>
		<circle cx="5" cy="5" r="2" fill="none" stroke="#ff0000"/>
		<rect y="8" width="2" height="2" fill="#0000ff"/></svg>`;
	const out = applyTarget(normalizeSvg(input, 't'), ['#ff0000']);
	assert.deepEqual(listColors(out), ['#0000ff']);
	assert.match(out, /currentColor/);
});
test('falha se tom não aparece', () => {
	const svg = normalizeSvg('<svg viewBox="0 0 1 1"><rect width="1" height="1" fill="#0000ff"/></svg>', 'x');
	assert.throws(() => applyTarget(svg, ['#00ff00']), /nenhum/);
});
```

- [ ] **Step 2: Rodar e ver falhar**: `npm run escudos:test`. Esperado: FAIL nos testes de `svg.test.ts`.
- [ ] **Step 3: Instalar o SVGO e implementar `svg.ts`** com as assinaturas acima.
- [ ] **Step 4: Rodar e ver passar**: `npm run escudos:test`. Esperado: 11 testes, 0 falhas.
- [ ] **Step 5: Commit**: `feat(escudos): normalização de SVG e troca da cor-alvo`

### Task 3: Fontes, Commons e `baixar`

**Files:**
- Create: `scripts/escudos/fontes.ts`, `scripts/escudos/commons.ts`, `scripts/escudos/baixar.ts`, `scripts/escudos/fontes.json`
- Test: `scripts/escudos/fontes.test.ts`, `scripts/escudos/commons.test.ts`
- Modify: `package.json` (script `"escudos:baixar": "node scripts/escudos/baixar.ts"`)

**Interfaces:**
- Consumes: `normalizeHex` (Task 1)
- Produces:
  - `interface Source { id: string; name: string; file: string; tones: string[]; target?: string; excluded?: string }`
  - `interface OriginalMeta { file: string; url: string; pageUrl: string; sha1: string; timestamp: string; license: string; author: string }`
  - `type OriginalsMeta = Record<string, OriginalMeta>`
  - `validateSources(data: unknown): Source[]`: lança `fontes.json: <id>: <problema>` se a lista não for array, o `id` não for kebab-case ou estiver duplicado (`id duplicado`), `name` vier vazio, `file` não casar com `/^File:.+\.svg$/`, algum hex de `tones`/`target` for inválido, ou `excluded` vier junto com `tones` não vazio. Retorna `tones`/`target` normalizados.
  - `imageInfoUrl(file: string): string`: `https://commons.wikimedia.org/w/api.php?action=query&format=json&formatversion=2&prop=imageinfo&iiprop=url|sha1|timestamp|extmetadata&titles=` seguido de `encodeURIComponent(file)`
  - `parseImageInfo(response: unknown, file: string): OriginalMeta`: lê `query.pages[0].imageinfo[0]`. Se a página vier com `missing`, lança `Commons: arquivo não encontrado: <file>`. Lança erro se `url` não terminar em `.svg`. `license` vem de `extmetadata.LicenseShortName.value`; `author` vem de `stripHtml(extmetadata.Artist.value)`, ou `'desconhecido'` se faltar; `pageUrl` vem de `descriptionurl`.
  - `stripHtml(html: string): string`: tira as tags, decodifica `&amp; &lt; &gt; &quot; &#39;` e apara os espaços
- `baixar.ts`, comportamento:
  - lê e valida `fontes.json` e lê `originais/meta.json` (`{}` se não existir);
  - para cada fonte não `excluded` sem `originais/<id>.svg`, ou cujo `meta[id].file` for diferente de `file`: busca o `imageInfoUrl`, baixa a `url`, confere o sha1 dos bytes (`node:crypto`) contra `meta.sha1` e grava;
  - sequencial; se uma fonte der erro, registra e segue pras outras;
  - no fim, grava `meta.json` ordenado por id, com tabs e `\n` final;
  - imprime `baixados: N · já tinha: N · erros: N` e sai com código 1 se houver erro.

- [ ] **Step 1: Escrever os testes**

```ts
// fontes.test.ts
const ok = { id: 'internacional', name: 'Internacional', file: 'File:Escudo do Sport Club Internacional.svg', tones: ['#E30613'] };
test('aceita e normaliza', () => assert.deepEqual(validateSources([ok])[0]?.tones, ['#e30613']));
test('id duplicado', () => assert.throws(() => validateSources([ok, ok]), /duplicado/));
test('arquivo sem .svg', () => assert.throws(() => validateSources([{ ...ok, file: 'File:X.png' }]), /internacional/));
test('excluded com tons', () => assert.throws(() => validateSources([{ ...ok, excluded: 'só preto e branco' }])));
test('hex inválido', () => assert.throws(() => validateSources([{ ...ok, tones: ['vermelho'] }])));

// commons.test.ts
const file = 'File:Escudo do Sport Club Internacional.svg';
const response = { query: { pages: [{ title: file, imageinfo: [{
	url: 'https://upload.wikimedia.org/wikipedia/commons/f/f1/Escudo_do_Sport_Club_Internacional.svg',
	descriptionurl: 'https://commons.wikimedia.org/wiki/File:Escudo_do_Sport_Club_Internacional.svg',
	sha1: 'abc', timestamp: '2022-08-30T00:00:00Z',
	extmetadata: { LicenseShortName: { value: 'Public domain' }, Artist: { value: '<a href="x">Sport Club Internacional</a>' } }
}] }] } };
test('lê imageinfo', () => assert.deepEqual(parseImageInfo(response, file), {
	file, url: response.query.pages[0].imageinfo[0].url, pageUrl: response.query.pages[0].imageinfo[0].descriptionurl,
	sha1: 'abc', timestamp: '2022-08-30T00:00:00Z', license: 'Public domain', author: 'Sport Club Internacional'
}));
test('arquivo inexistente', () => assert.throws(
	() => parseImageInfo({ query: { pages: [{ title: 'File:Y.svg', missing: true }] } }, 'File:Y.svg'), /não encontrado/));
test('url codifica o título', () => assert.match(imageInfoUrl(file), /titles=File%3AEscudo%20do%20Sport/));
```

- [ ] **Step 2: Rodar e ver falhar**: `npm run escudos:test`. Esperado: FAIL nos testes novos.
- [ ] **Step 3: Implementar `fontes.ts` e `commons.ts`** com as assinaturas acima.
- [ ] **Step 4: Rodar e ver passar**: `npm run escudos:test`. Esperado: 19 testes, 0 falhas.
- [ ] **Step 5: Implementar `baixar.ts`** e criar `fontes.json` com uma só fonte: `{ "id": "internacional", "name": "Internacional", "file": "File:Escudo do Sport Club Internacional.svg", "tones": [] }`.
- [ ] **Step 6: Rodar contra o Commons de verdade**: `npm run escudos:baixar`. Esperado: `baixados: 1`, `scripts/escudos/originais/internacional.svg` existe, `meta.json` tem `"license": "Public domain"`. Rodar de novo: `baixados: 0 · já tinha: 1`.
- [ ] **Step 7: Commit** (código, `fontes.json`, `originais/`): `feat(escudos): fontes e download do Commons`

### Task 4: Lado do jogo (`validar.ts` e `escudos.ts`)

**Files:**
- Create: `src/lib/games/paleta/escudos/validar.ts`, `src/lib/games/paleta/escudos/escudos.ts`, `src/lib/games/paleta/escudos/escudos.json` (conteúdo `[]`)
- Test: `scripts/escudos/validar.test.ts` (importa `../../src/lib/games/paleta/escudos/validar.ts`)

**Interfaces:**
- Produces:
  - `interface EscudoSource { file: string; url: string; license: string; author: string }`
  - `interface Escudo { id: string; name: string; target: string; source: EscudoSource }`
  - `validateEscudos(data: Escudo[], idsWithSvg: readonly string[]): Escudo[]`: lança `paleta/escudos: <problema>` se a lista estiver vazia (`lista vazia`), houver id duplicado, `target` não casar com `/^#[0-9a-f]{6}$/`, ou algum id não tiver SVG (`<id> sem SVG`)
  - `escudos.ts`:
    - `export const escudos: Escudo[]` = `validateEscudos(rawData, ids)`, com os ids tirados das chaves de `import.meta.glob<string>('./*.svg', { query: '?raw', import: 'default' })`;
    - `export function loadEscudoSvg(id: string): Promise<string>`, que carrega sob demanda e lança erro se o id não existir;
    - comentário no topo: o modo só importa este arquivo quando houver escudos, porque a lista vazia lança erro.

- [ ] **Step 1: Escrever os testes**

```ts
const inter: Escudo = { id: 'internacional', name: 'Internacional', target: '#e30613',
	source: { file: 'File:X.svg', url: 'https://u/x.svg', license: 'Public domain', author: 'SCI' } };
test('válido', () => assert.equal(validateEscudos([inter], ['internacional']).length, 1));
test('vazia', () => assert.throws(() => validateEscudos([], []), /vazia/));
test('duplicado', () => assert.throws(() => validateEscudos([inter, inter], ['internacional'])));
test('hex maiúsculo', () => assert.throws(() => validateEscudos([{ ...inter, target: '#E30613' }], ['internacional'])));
test('sem SVG', () => assert.throws(() => validateEscudos([inter], []), /sem SVG/));
```

- [ ] **Step 2: Rodar e ver falhar**: `npm run escudos:test`. Esperado: FAIL nos testes novos.
- [ ] **Step 3: Implementar `validar.ts`, `escudos.ts` e criar `escudos.json`** com `[]`.
- [ ] **Step 4: Verificar**: `npm run escudos:test` dá 24 testes e 0 falhas; `npm run check` dá 0 erros e 0 warnings; `npm run build` termina com `✔ done`.
- [ ] **Step 5: Commit**: `feat(paleta): tipo e validação dos escudos`

### Task 5: `processar` e folha de conferência

**Files:**
- Create: `scripts/escudos/folha.ts`, `scripts/escudos/processar.ts`
- Test: `scripts/escudos/folha.test.ts`
- Modify: `package.json` (script `"escudos:processar": "node scripts/escudos/processar.ts"`), `.gitignore` (linha `scripts/escudos/conferencia.html`)

**Interfaces:**
- Consumes: Tasks 1 a 4 (`isChromatic`, `forgottenTones`, `normalizeSvg`, `rejectionReason`, `listColors`, `applyTarget`, `validateSources`, `OriginalsMeta`, `validateEscudos`, `Escudo`)
- Produces:
  - `type SheetStatus = 'pronto' | 'pendente' | 'fora' | 'recusado' | 'erro'`
  - `interface SheetItem { id: string; name: string; status: SheetStatus; message?: string; original?: string; painted?: string; colors: string[]; tones: string[] }`
  - `buildSheet(items: SheetItem[]): string`: HTML autocontido, um card por item com:
    - nome, status e mensagem (texto escapado);
    - o `original` inline;
    - o `painted` inline dentro de um elemento com `style="color:#ff00ff"`;
    - a lista de cores: amostra, hex, marca "cromática" (`isChromatic`), marca "alvo" se estiver em `tones`, e um `<span data-area>`.

    Um script inline preenche as áreas: rasteriza o `original` (`Image` de `data:image/svg+xml;charset=utf-8,` + `encodeURIComponent`) num canvas 240×240. Conta os pixels com alfa ≥ 128, atribui cada um à cor listada mais próxima em RGB (descarta se a distância passar de 60) e escreve a % sobre os pixels opacos. O CSS da folha pode ter cores fixas: é ferramenta interna, não página do site.
- `processar.ts`, comportamento:
  1. Valida `fontes.json`, lê `originais/meta.json` e apaga os `*.svg` de `src/lib/games/paleta/escudos/`.
  2. Para cada fonte:
     - `excluded`: status `fora`, com o motivo;
     - sem original: `erro`;
     - `normalizeSvg(original, id)`; se `rejectionReason` vier preenchido: `recusado`;
     - `colors = listColors`;
     - `tones` vazio: `pendente`;
     - `forgottenTones` não vazio: `erro` (`tom parecido ficou de fora: #...`);
     - senão, `applyTarget`: grava `<id>.svg` e vira `pronto`, com o `Escudo` `{ id, name, target: target ?? tones[0], source: { file, url: pageUrl, license, author } }` tirado do meta.
  3. Grava `escudos.json` (ordem de `fontes.json`, tabs, `\n` final). Se a lista não estiver vazia, passa por `validateEscudos`.
  4. Grava `scripts/escudos/conferencia.html` e imprime `prontos: N · pendentes: N · fora: N · recusados: N · erros: N`.
  5. Sai com código 1 se houver recusados ou erros.

- [ ] **Step 1: Escrever o teste**

```ts
test('folha', () => {
	const html = buildSheet([{ id: 'internacional', name: '<b>Inter</b>', status: 'pronto',
		original: '<svg/>', painted: '<svg/>', colors: ['#e30613', '#ffffff'], tones: ['#e30613'] }]);
	assert.match(html, /internacional/);
	assert.match(html, /#e30613/);
	assert.match(html, /#ff00ff/);
	assert.match(html, /&lt;b&gt;Inter&lt;\/b&gt;/);
});
```

- [ ] **Step 2: Rodar e ver falhar**: `npm run escudos:test`. Esperado: FAIL em `folha.test.ts`.
- [ ] **Step 3: Implementar `folha.ts` e `processar.ts`**, e adicionar o script npm e a linha no `.gitignore`.
- [ ] **Step 4: Rodar os testes**: `npm run escudos:test`. Esperado: 25 testes, 0 falhas.
- [ ] **Step 5: Pendente**: `npm run escudos:processar` com `tones: []` no Inter. Esperado: `prontos: 0 · pendentes: 1`. Tirar print da folha:
  `google-chrome --headless=new --disable-gpu --hide-scrollbars --window-size=1200,900 --screenshot=/tmp/claude-1000/s/181193405121/scratchpad/folha.png file://$PWD/scripts/escudos/conferencia.html`
  e abrir o PNG com Read. Esperado: o escudo aparece e as cores aparecem com % de área.
- [ ] **Step 6: Pronto**: pôr em `tones` o hex vermelho de maior área que a folha mostrou e rodar de novo. Esperado: `prontos: 1`; `src/lib/games/paleta/escudos/internacional.svg` contém `currentColor`; no print, o magenta cobre todo o vermelho e só ele.
- [ ] **Step 7: Limpeza de obsoletos**: voltar `tones` para `[]` e rodar de novo. Esperado: `internacional.svg` some da pasta de saída e `escudos.json` vira `[]`. Restaurar os `tones` do Step 6 e rodar de novo.
- [ ] **Step 8: Verificar e commitar**: `npm run check && npm run build` passam. Commit: `feat(escudos): processamento e folha de conferência`

### Task 6: Curadoria dos 20 clubes da Série A 2026

**Files:**
- Modify: `scripts/escudos/fontes.json`, `scripts/escudos/originais/*`, `src/lib/games/paleta/escudos/*`

Ids e nomes, nesta ordem: `athletico-paranaense` Athletico-PR, `atletico-mineiro` Atlético-MG, `bahia` Bahia, `botafogo` Botafogo, `bragantino` Bragantino, `chapecoense` Chapecoense, `corinthians` Corinthians, `coritiba` Coritiba, `cruzeiro` Cruzeiro, `flamengo` Flamengo, `fluminense` Fluminense, `gremio` Grêmio, `internacional` Internacional, `mirassol` Mirassol, `palmeiras` Palmeiras, `remo` Remo, `santos` Santos, `sao-paulo` São Paulo, `vasco` Vasco, `vitoria` Vitória.

- [ ] **Step 1: Achar o arquivo de cada clube**: a imagem da infobox do artigo na Wikipédia em português é o escudo atual. Consultar `https://pt.wikipedia.org/w/api.php?action=query&format=json&formatversion=2&prop=pageimages&piprop=name&titles=<artigo>` (com o User-Agent das restrições). Se o resultado não for `.svg` ou não for o escudo, buscar no Commons (`list=search&srnamespace=6`). Preencher `fontes.json` com `tones: []`.
- [ ] **Step 2: Baixar**: `npm run escudos:baixar`. Esperado: `erros: 0`; todo id não `excluded` tem original e licença no `meta.json`.
- [ ] **Step 3: Processar e olhar**: `npm run escudos:processar` e um print da folha inteira (aumentar `--window-size` até caber, ou tirar vários). Olhar cada escudo.
- [ ] **Step 4: Curar cada clube** pela regra da spec:
  - `tones` = todos os hex do grupo cromático de maior área (o `processar` dá `erro` se faltar algum tom parecido);
  - `target` só se o gabarito não for `tones[0]`;
  - `excluded` com o motivo se o maior grupo cromático ficar abaixo de 10% da área. Botafogo e Santos devem cair aqui, mas confirmar pela folha;
  - recusado: procurar uma versão chapada; se não houver, `excluded` com o motivo.
- [ ] **Step 5: Repetir os Steps 3 e 4** até `pendentes: 0 · recusados: 0 · erros: 0`. No print final, o magenta cobre exatamente a região-alvo de cada escudo pronto.
- [ ] **Step 6: Verificar**: `npm run escudos:test && npm run check && npm run build` passam.
- [ ] **Step 7: Commit**: `feat(escudos): escudos da Série A 2026`
- [ ] **Step 8: Aprovação do usuário**: mostrar os prints da folha e uma tabela com `id`, cor-alvo, `excluded` e licença. Ajustar o que ele pedir, rodar o Step 6 de novo e commitar.
