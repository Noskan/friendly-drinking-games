# Meia palavra: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** jogo de sala em que cada um completa, no próprio celular, uma frase famosa cortada cedo.

**Architecture:** módulo puro (`GameModule`) no servidor de salas, com relógio no padrão do Paleta: o estado guarda a
hora em que a rodada abriu e os celulares avisam no prazo. A correção é uma função pura de comparação aproximada. A
página usa `SalaSession` e as telas comuns de sala.

**Tech Stack:** SvelteKit 3, Svelte 5 (runes), TypeScript estrito, PartyServer, `node --test`. Nenhuma dependência nova.

**Spec:** `docs/superpowers/specs/2026-12-18-meia-palavra-design.md`

## Global Constraints

- Node 24 (`.nvmrc`). Runes; sem stores, sem `export let`. Imports `#lib/...` com extensão; links com `resolve`.
- `match.ts`, `rules.ts`, `timeline.ts`, `module.ts` não importam Svelte, `$app`, componentes nem JSON.
- Estado é JSON puro: sem `undefined`, `Map` ou `Date`.
- Cores, bordas e medidas só pelos tokens de `src/app.css`. Alvo de toque com `--tap-size`.
- Copy informal, imperativo de "você". Comentários e copy em português.
- Pontos: acerto 2, extra do primeiro 1. Pessoas: 2 a 12. Rodadas: 5, 10, 15, 20 (padrão 10). Segundos: 15, 30, 45, 60
  (padrão 30). Resposta: até 80 caracteres. Folga depois do prazo: 1500 ms. Anfitrião ausente: 30000 ms.
- `PROTOCOL_VERSION` continua 3.
- Antes da revelação, a visão não contém resposta, variantes, origem, texto alheio nem o id da frase.

## Review Focus

1. Resposta só com emoji ou pontuação ("🤷", "!!!"): conta como enviada e errada; nunca bate com nada. (Tarefas 2 e 4)
2. Ninguém respondeu até o prazo: a rodada fecha, todos com 0 e "não respondeu". (Tarefa 4)
3. Dois toques em "Próxima frase", ou dois celulares ao mesmo tempo: passa uma rodada só. (Tarefa 4)
4. Celular que volta depois da revelação com texto não enviado: o envio atrasado é recusado e nada muda. (Tarefa 4)
5. Anfitrião sai durante a revelação: quem herda o posto julga e passa a rodada. (Tarefa 4)

---

### Task 1: Peças compartilhadas

**Files:**
- Create: `src/lib/utils/text.ts`, `src/lib/components/TimerBar.svelte`, `tests/utils/text.test.ts`
- Modify: `src/lib/games/cao/rules.ts`, `src/lib/games/se-passou/draw.ts`, `src/lib/utils/format.ts`,
  `src/lib/games/paleta/timeline.ts`, `src/lib/games/paleta/PaletaSala.svelte`,
  `src/lib/games/paleta/PaletaSolo.svelte`, `package.json` (`sala:test` ganha `tests/utils/*.test.ts`)
- Delete: `src/lib/games/paleta/TimerBar.svelte`

**Interfaces (produces):**
- `normalizeText(text: string): string` em `#lib/utils/text.ts`; `cao/rules.ts` reexporta
- `interface DrawItem { id: string; category: string }` e
  `drawQuestion<Q extends DrawItem>(questions: readonly Q[], history: SePassouHistory, rng?: Rng): DrawResult<Q>`
- `formatSeconds(ms: number): string` em `#lib/utils/format.ts`
- `#lib/components/TimerBar.svelte` com as mesmas props (`remainingMs`, `totalMs`, `prefix?`)

- [ ] **Step 1: teste** `tests/utils/text.test.ts`: `normalizeText('  É PRA "já"!  ') === 'e pra ja'`;
  `normalizeText('🤷') === ''`; `formatSeconds(9900) === '9,9'`; `drawQuestion` com itens `{ id, category, start }`
  devolve o item inteiro (`question.start` existe no tipo e no valor)
- [ ] **Step 2:** rodar `node --test tests/utils/text.test.ts`. Expected: FAIL, módulo `text.ts` não existe
- [ ] **Step 3:** mover as três peças sem mudar o comportamento
- [ ] **Step 4:** `npm run sala:test && npm run paleta:test && npm run previews:test && npm run check`. Expected: tudo
  passa, com os testes antigos do Caô, do Se passou e do Paleta sem alteração
- [ ] **Step 5:** commit `refactor: normalizeText, sorteio e barra de tempo compartilhados`

### Task 2: Correção e regras

**Files:**
- Create: `src/lib/games/meia-palavra/types.ts`, `match.ts`, `rules.ts`; `tests/meia-palavra/match.test.ts`,
  `tests/meia-palavra/rules.test.ts`

**Interfaces (produces):**
```ts
interface MeiaPalavraCategory { id: string; name: string; color: MeiaPalavraCategoryColor }
interface MeiaPalavraPhrase { id: string; category: string; start: string; answer: string; accept?: string[]; source?: string }
interface MeiaPalavraData { categories: MeiaPalavraCategory[]; phrases: MeiaPalavraPhrase[] }
/** Na ordem de chegada. `matched`: o app aceitou. `correct`: vale agora (o anfitrião pode mudar). */
interface MeiaPalavraAnswer { id: string; text: string; onTime: boolean; matched: boolean; correct: boolean }
interface MeiaPalavraSettings { rounds: number; seconds: number }

// match.ts
matchesAnswer(typed: string, phrase: Pick<MeiaPalavraPhrase, 'start' | 'answer' | 'accept'>): boolean
// rules.ts
cleanAnswer(raw: string): string
roundPoints(answers: readonly MeiaPalavraAnswer[]): { points: Record<string, number>; first: string | null }
validateMeiaPalavraData(data: MeiaPalavraRawData): MeiaPalavraData
ROUND_OPTIONS, DEFAULT_ROUNDS, SECONDS_OPTIONS, DEFAULT_SECONDS, HIT_POINTS, FIRST_BONUS, MAX_ANSWER_LENGTH, MIN_PLAYERS, MAX_PLAYERS
```

Regra do limite de letras (tamanho da resposta preparada, com espaços): `n <= 4 ? 0 : min(3, max(1, floor(n / 6)))`.
Distância com troca, inserção, remoção e inversão de vizinhas. O começo repetido é tirado quando a resposta digitada
começa com as últimas `k` palavras do começo, para todo `k`, e sobra alguma palavra.

- [ ] **Step 1: testes de `match`**: as 10 linhas da tabela "Exemplos conferidos" da spec, mais: `pau de espeto` recusa;
  `esepto de pau` aceita; `eu sou seu pai` aceita para "Luke, eu"; `pra` = `para`; variante de `accept` aceita; `🤷`,
  `!!!` e vazio recusam; resposta `é ouro` (6 letras) perdoa 1, resposta de 4 letras não perdoa nenhuma
- [ ] **Step 2: testes de `rules`**: `cleanAnswer('  a   b ') === 'a b'` e corta em 80; `roundPoints` dá 3/2/0 na ordem
  de chegada; resposta com `onTime: false` ganha 2 e não leva o extra, mesmo chegando antes; sem acerto, `first` é null;
  mudar `correct` do primeiro para false passa o extra ao próximo; `validateMeiaPalavraData` lança para id repetido,
  categoria desconhecida ou vazia, começo repetido (normalizado), começo que contém a resposta, variante já aceita sem
  ela, resposta acima de 80
- [ ] **Step 3:** rodar `node --test tests/meia-palavra/*.test.ts`. Expected: FAIL, módulos não existem
- [ ] **Step 4:** implementar
- [ ] **Step 5:** rodar de novo. Expected: PASS
- [ ] **Step 6:** commit `feat(meia-palavra): correção aproximada e regras de pontos`

### Task 3: Frases

**Files:**
- Create: `src/lib/games/meia-palavra/data.json`, `logic.ts`; `tests/meia-palavra/data.test.ts`

**Interfaces (produces):** `meiaPalavraData: MeiaPalavraData` em `logic.ts`.

- [ ] **Step 1:** conferir cada frase na web (Wikipédia, Wikiquote e busca). Sem confirmação, fica fora
- [ ] **Step 2: teste** `data.test.ts`: `validateMeiaPalavraData(raw)` não lança; 9 categorias, cada uma com 18 frases ou
  mais; toda frase aceita a própria resposta, cada variante e a frase inteira digitada; nenhuma frase aceita a resposta
  de outra
- [ ] **Step 3:** rodar. Expected: FAIL, `data.json` não existe
- [ ] **Step 4:** gerar `data.json` e `logic.ts`
- [ ] **Step 5:** rodar. Expected: PASS
- [ ] **Step 6:** commit `feat(meia-palavra): frases conferidas em 9 categorias`

### Task 4: Módulo da sala

**Files:**
- Create: `src/lib/games/meia-palavra/timeline.ts`, `module.ts`; `tests/meia-palavra/timeline.test.ts`,
  `tests/meia-palavra/module.test.ts`
- Modify: `types.ts`, `src/lib/sala/protocol.ts` (`ROOM_GAME_IDS`), `server/modules.ts`, `tests/sala/protocol.test.ts`,
  `package.json` (`sala:test` ganha `tests/meia-palavra/*.test.ts`)

**Interfaces (produces):**
```ts
type MeiaPalavraAction =
	| { type: 'answer'; text: string; auto: boolean; turn: number }
	| { type: 'close' | 'skip' | 'next'; turn: number }
	| { type: 'judge'; playerId: string; correct: boolean; turn: number };

interface MeiaPalavraEntryView { id: string; name: string; text: string | null; correct: boolean; byTable: boolean; first: boolean; points: number; total: number; left: boolean }
interface MeiaPalavraView {
	phase: 'writing' | 'revealed' | 'end'; round: number; totalRounds: number; turn: number;
	startedAt: number; openedAt: number; answerMs: number; revealedAt: number | null;
	phrase: { start: string; categoryName: string; categoryColor: MeiaPalavraCategoryColor; answer: string | null; source: string | null };
	restarted: boolean; players: { id: string; name: string; score: number; left: boolean; sent: boolean }[];
	me: string | null; myAnswer: string | null; entries: MeiaPalavraEntryView[] | null; history?: SePassouHistory;
}
createMeiaPalavraModule(data: MeiaPalavraData): MeiaPalavraModule
// timeline.ts
CLOSE_GRACE_MS = 1500, HOST_AWAY_MS = 30000
remainingMs(view, now): number
answerDuty(view, now, hasDraft: boolean, sent: AnswerSent): { type: 'answer' } | { type: 'close' } | null
recordSent(view, now, sent, duty): AnswerSent        // NOTHING_SENT inicial; a chave é startedAt + turn
canPass(view, now, { isHost, hostConnected }): boolean
```

Decisões: `players[].score` guarda só as rodadas passadas e a visão soma a rodada revelada; `next` e `finish` na
revelação somam de vez. `history` só vai para o anfitrião depois da revelação, porque o id da frase pode entregar a
resposta. `leave` não recebe a hora: na escrita tira a resposta de quem saiu, e quem fecha a rodada é o `close`.

- [ ] **Step 1: testes de `timeline`**: nada antes do prazo; `answer` no prazo só com rascunho e só uma vez; `close`
  em prazo + 1800 ms, repetido a cada 2 s; `close` na hora quando todos os que restam enviaram; quem não joga não manda;
  partida nova com o mesmo `turn` manda de novo; `canPass` do anfitrião sempre, dos outros só com ele fora e após 30,3 s
- [ ] **Step 2: testes de `module`**: revela com todos; `close` recusado antes da folga e aceito depois; envio após a
  folga recusado; envio automático sem extra; segundo envio recusado; `judge` só do anfitrião e só na revelação, com
  extra refeito e `byTable`; `skip` mantém a rodada e troca a frase; `next` dobrado passa uma só; `next` de outro
  jogador só após 30 s; fim por rodadas com a soma certa; `finish` na escrita descarta e na revelação soma; saída com
  menos de 2 encerra; segredo da visão na escrita (o JSON não contém resposta, variante, origem, id nem texto alheio);
  ninguém respondeu; resposta "🤷"; quem herda o posto julga e passa; `parseSettings`, `parseAction` e `parseCarry`
  recusam lixo; o estado sobrevive a `JSON.parse(JSON.stringify(s))`
- [ ] **Step 3:** rodar. Expected: FAIL, módulos não existem
- [ ] **Step 4:** implementar e registrar no servidor
- [ ] **Step 5:** `npm run sala:test && npm run server:check`. Expected: PASS
- [ ] **Step 6:** commit `feat(meia-palavra): módulo de sala com tempo e julgamento do anfitrião`

### Task 5: Página e home

**Files:**
- Create: `src/routes/meia-palavra/+page.svelte`, `src/lib/games/meia-palavra/OptionPicker.svelte`,
  `RoundList.svelte`, `preview.ts`, `Preview.svelte`; `tests/previews/meia-palavra.test.ts`
- Modify: `src/lib/games/index.ts` (antes do Quiz), `src/lib/games/previews.ts`

**Interfaces:** consome a visão, as ações e o `timeline` da Task 4. `OptionPicker`: `{ label, options: { value: number;
text: string }[], value: number, onchange: (value: number) => void }`. `RoundList`: `{ entries, me, onjudge?: (id:
string, correct: boolean) => void }`.

Registro: `id: 'meia-palavra'`, `name: 'Meia palavra'`, `description: 'A frase começa, você termina. Ditado, filme, meme
e mais.'`, `emoji: '💬'`, `color: 'teal'`, `minPlayers: 2`, `maxPlayers: 12`, `route: 'meia-palavra/'`.

- [ ] **Step 1: teste da prévia**: frase e resposta batem com o `data.json`; `matchesAnswer` aceita a resposta certa da
  cena e recusa a errada; instantes do roteiro
- [ ] **Step 2:** rodar `npm run previews:test`. Expected: FAIL
- [ ] **Step 3:** prévia, registro e página, pelas telas do mockup aprovado
- [ ] **Step 4:** `npm run previews:test && npm run check && npm run build`. Expected: PASS e
  `build/meia-palavra/index.html` existe
- [ ] **Step 5:** commit `feat(meia-palavra): página de sala e prévia na home`

### Task 6: Partida de verdade e documentação

**Files:**
- Modify: `CLAUDE.md` (estrutura, comandos, rotas)

- [ ] **Step 1:** servidor local + site local e dois celulares de 360px no Chrome: criar sala, escolher 5 rodadas e 15s,
  jogar com acerto, erro, erro de digitação, "Aceitar", "Recusar", pular, fim do tempo com rascunho, fim do tempo sem
  resposta, placar final e "Jogar de novo". Expected: nenhum erro no console, nada passa da largura da tela
- [ ] **Step 2:** conferir as fotos das telas contra o mockup
- [ ] **Step 3:** `CLAUDE.md`
- [ ] **Step 4:** tudo junto: `sala:test`, `paleta:test`, `previews:test`, `server:check`, `check`, `build`. Expected: PASS
- [ ] **Step 5:** commit `docs: Meia palavra no CLAUDE.md`, revisão do branch inteiro, merge na `main` e push
