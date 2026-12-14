# Se passou: histórico, partida salva, categorias e mais perguntas

Data: 2026-12-14

## Intenção

Numa noite de jogo (3 partidas, 7 pessoas) as 50 perguntas acabaram: cada partida com 7 pessoas e
3 vidas dura 18–20 rodadas. E um reload sem querer apaga a memória do baralho, então as perguntas
voltam a se repetir, e a partida em andamento (vidas, rodada) se perde. O grupo também quer
variedade: não pode cair pergunta de esporte toda hora.

## Objetivos

1. **Histórico de perguntas** salvo no navegador: reload, fechar a aba ou jogar no dia seguinte não
   repete pergunta enquanto houver pergunta nova.
2. **Partida salva**: reload no meio da partida volta exatamente onde estava.
3. **Zerar histórico** no setup, com confirmação.
4. **Categorias** (8), mostradas como etiqueta na pergunta, e **sorteio em rodízio** para elas
   ficarem bem distribuídas.
5. **~150 perguntas** (~100 novas), ~19 por categoria.

## Não objetivos

- Filtrar categorias antes de jogar (descartado pelo usuário: com ~19 por categoria, filtrar acaba
  numa partida).
- Histórico no Quiz ou no Impostor (dá para reaproveitar depois, mas não agora).
- Sincronizar histórico entre celulares: cada aparelho tem o seu.

## Anti-objetivos

- Repetir pergunta depois de um reload.
- Mesma categoria duas vezes seguidas (exceto quando só sobrou uma categoria com pergunta).
- Partida antiga "assombrando": voltar ao jogo depois de sair (ou no outro dia) e cair numa
  partida velha sem jeito de começar outra.
- Mais toques por rodada do que hoje.

## Abordagens

**Persistência do histórico (decidido pelo usuário)**: `localStorage` com os **ids** das perguntas
usadas. Descartados: guardar a ordem do baralho (pergunta nova não entraria sozinha) e usar o texto
da pergunta como chave (corrigir um erro de digitação "ressuscitaria" a pergunta).

**Distribuição das categorias (usuário escolheu A)**:

- **A) Rodízio embaralhado (escolhida).** Embaralha as categorias, tira uma pergunta de cada nessa
  ordem, reembaralha quando passa por todas. A cada 8 perguntas, todas aparecem uma vez; nunca a
  mesma duas vezes seguidas, nem na virada do rodízio.
- **B) Sorteia a categoria, depois a pergunta, sem repetir a anterior.** Menos previsível, mas pode
  cair esporte 4 vezes em 10. Descartada: é o que o usuário quer evitar.

**Categorias no jogo (usuário escolheu)**: só etiqueta no card, sem filtro.

## Design

### 1. Dados (`src/lib/games/se-passou/`)

`data.json` ganha a lista de categorias, e cada pergunta ganha `id` e `category`:

```json
{
	"categories": [
		{ "id": "cotidiano", "name": "Cotidiano", "color": "yellow" },
		{ "id": "corpo", "name": "Corpo humano", "color": "pink" },
		{ "id": "natureza", "name": "Animais e natureza", "color": "lime" },
		{ "id": "geografia", "name": "Geografia", "color": "teal" },
		{ "id": "historia", "name": "História", "color": "tan" },
		{ "id": "esporte", "name": "Esporte", "color": "cyan" },
		{ "id": "ciencia", "name": "Ciência e espaço", "color": "blue" },
		{ "id": "cultura", "name": "Cultura pop e tecnologia", "color": "lilac" }
	],
	"questions": [
		{
			"id": "galgo-velocidade",
			"category": "natureza",
			"question": "Qual a velocidade máxima de um galgo correndo, em km/h?",
			"answer": 72,
			"unit": "km/h"
		}
	]
}
```

```ts
export interface SePassouCategory {
	/** Identificador estável, kebab-case. */
	id: string;
	/** Nome exibido na etiqueta. */
	name: string;
	/** Fundo da etiqueta: uma cor de Chip, exceto branco e laranja. */
	color: string;
}

export interface SePassouQuestion {
	/** Identificador estável, kebab-case. Fica salvo no navegador: nunca mude o id de uma pergunta publicada. */
	id: string;
	/** Id de uma categoria de `categories`. */
	category: string;
	question: string;
	answer: number;
	unit?: string;
	asOf?: string;
}

export interface SePassouData {
	categories: SePassouCategory[];
	questions: SePassouQuestion[];
}
```

Validação em `validateSePassouData` (quebra o build), além da atual:

- `categories` não vazia, ids únicos e kebab-case, nomes não vazios.
- `color` de cada categoria é uma cor de Chip válida, nem `white` nem `orange`, e sem repetir entre
  categorias.
- Cada pergunta: `id` kebab-case (`/^[a-z0-9]+(-[a-z0-9]+)*$/`) e único; `category` existe.
- Toda categoria tem pelo menos 1 pergunta.

Categoria fica no JSON (e não num union no código) porque é conteúdo, como as perguntas.

### 2. Sorteio com histórico (função pura em `logic.ts`)

Estado do histórico, salvo em `localStorage` na chave `rodada:se-passou:history`:

```ts
interface SePassouHistory {
	v: 1;
	/** Ids das perguntas já mostradas, na ordem em que saíram. */
	used: string[];
	/** Categorias que ainda faltam no rodízio atual, na ordem em que vão sair. */
	cycle: string[];
}
```

`drawQuestion(data, history, rng) → { question, history, restarted }`, pura e com `Rng` injetável
(como no Impostor):

1. Disponível = perguntas cujo `id` não está em `used`. Se não há nenhuma: **recomeça do zero**
   (`used` = só a pergunta que está na tela, se houver, para não repeti-la em seguida; `cycle` = [])
   e marca `restarted = true`.
2. Tira de `cycle` as categorias sem pergunta disponível.
3. Se `cycle` ficou vazio: novo rodízio = categorias com pergunta disponível, embaralhadas. Se a
   primeira for a categoria da última pergunta de `used` e houver mais de uma, troca a primeira de
   lugar com outra (sem repetir na virada).
4. Pega a primeira categoria de `cycle`, sorteia uma pergunta disponível dela, adiciona o id em
   `used`.

Regras:

- A pergunta conta como usada quando aparece, inclusive se for pulada. Pular tira a próxima do
  rodízio (outra categoria).
- Ids em `used` que não existem mais no `data.json` são ignorados (e podem ser limpos no load).
- Categoria esgotada sai do rodízio até o histórico zerar. Perto do fim do histórico pode sobrar
  uma categoria só; aí repetir é inevitável.
- "Jogar de novo" continua o mesmo histórico.

O baralho em memória (`#deck`) da classe some: o histórico substitui.

### 3. Partida salva

Salva em **`sessionStorage`** (chave `rodada:se-passou:match`), não em `localStorage`. Motivo: o
reload sem querer acontece na mesma aba, e o `sessionStorage` sobrevive a ele; mas uma aba nova
(abrir o site no outro dia) começa limpa, sem partida velha. Com `localStorage` precisaria de
validade por tempo.

```ts
interface SavedMatch {
	v: 1;
	phase: 'question' | 'revealed' | 'result' | 'end';
	players: SePassouPlayer[];
	round: number;
	/** Id da pergunta na tela. */
	questionId: string;
	lastLoserName: string | null;
}
```

- Salva a cada ação que muda o estado (`start`, `reveal`, `skip`, `confirmLoss`, `next`,
  `playAgain`). A seleção de quem perde (`selected`) não é salva: depois do reload, escolhe de novo.
- `changePlayers()` apaga a partida salva.
- **Sair pelo "←" confirmando** apaga a partida salva. O `GameHeader` ganha um callback opcional
  `onleave` chamado quando a saída é confirmada (ou quando não precisa confirmar).
- No load: se a partida salva é válida (formato, `v`, jogadores, `questionId` existente), a página
  volta nela. Se o `questionId` não existe mais (deploy novo trocou a pergunta), sorteia outra e
  segue na fase `question`. Qualquer outro problema: ignora e mostra o setup.
- A restauração não deve piscar o setup nem animar troca de tela: a página só renderiza o palco
  depois de carregar (como hoje com `roster.loaded`).

### 4. Zerar histórico (setup)

Abaixo do cadastro de jogadores, só se `used` tem algum id válido:

```
Já saíram 34 de 150 perguntas.   [ Zerar ]
```

- Botão `white`, pequeno; confirmação com `confirm()` (mesmo padrão do `GameHeader`), ex.:
  "Zerar o histórico? As perguntas que já saíram podem voltar."
- Zerar limpa `used` e `cycle`.

### 5. Recomeço automático

Quando o histórico esgota no meio da partida (`restarted`), a pergunta mostra um aviso curto no
card, ex.: chip "Acabaram as perguntas, recomeçando". Só naquela pergunta.

### 6. Etiqueta de categoria (uma cor por categoria)

No card da pergunta: `<Chip color={categoria.color}>{categoria.name}</Chip>`, antes do chip
"atualizado em…". O chip de data passa de azul para **branco**, para não competir com a categoria.

O tema tem 5 cores de destaque e laranja significa erro, então entram **4 cores novas** em
`src/app.css`. Todas com texto `--ink` acima de 4,5:1 de contraste:

| Categoria | Cor | Token | Contraste com `--ink` |
| --- | --- | --- | --- |
| Cotidiano | amarelo | `--yellow` `#FFC900` | 12,2 |
| Corpo humano | rosa | `--pink` `#FF90E8` | 9,4 |
| Animais e natureza | verde-limão | `--lime` `#B8F28B` (nova) | 14,5 |
| Geografia | verde-água | `--teal` `#23A094` | 5,9 |
| História | bege | `--tan` `#E3C08D` (nova) | 11,0 |
| Esporte | ciano | `--cyan` `#7FDBEA` (nova) | 11,9 |
| Ciência e espaço | azul | `--blue` `#90A8ED` | 8,1 |
| Cultura pop e tecnologia | lilás | `--lilac` `#C4A1FF` (nova) | 8,9 |

- Tipos em `src/lib/types.ts`: nova `ExtraColor = 'lime' | 'tan' | 'cyan' | 'lilac'`, e
  `SurfaceColor` passa a ser `AccentColor | ExtraColor | 'white'`, então `Chip` e `Card` aceitam as
  novas. `AccentColor` (cor de jogo) e `ButtonVariant` não mudam: as novas são só para superfícies.
- `Chip.svelte` (e `Card.svelte`) ganham as classes das 4 cores.
- CLAUDE.md: tabela de tokens ganha as 4 cores, com a nota de que são de superfície (etiquetas,
  cards), não cor de jogo nem de botão.

### 7. Perguntas

- As 50 atuais ganham `id` e `category`. Distribuição atual: Geografia 13, Cultura pop e
  tecnologia 10, História 8, Esporte 6, Ciência e espaço 5, Animais e natureza 4, Corpo humano 2,
  Cotidiano 2.
- Completar até ~19 por categoria (~150 no total, ~100 novas).
- Mesmo critério do design original: resposta numérica de faixa larga, "dá pra ter uma noção mas
  quase ninguém sabe o número exato", fato conferido. Respostas que mudam com o tempo levam `asOf`.
- **Médias valem** (decidido pelo usuário), desde que de fonte: o texto da pergunta deixa claro que é
  média ("em média", "mais ou menos").
- A pergunta da pipoca não entra (sem fonte com o número); entra outra parecida do cotidiano.
- Evitar perguntas de "Em que ano…" demais numa categoria só: variar o formato.

## Calls do implementador

- Nomes exatos das funções e onde fica o acesso ao storage (helper pequeno com `try/catch`, como o
  `PlayerRoster`).
- Ids das perguntas (kebab-case curto e descritivo).
- Texto final do aviso de recomeço, da confirmação de zerar e da linha "Já saíram…".
- Quais perguntas novas entram, respeitando as regras acima.

## Calls minhas (não decididas pelo usuário)

- Partida em `sessionStorage` (histórico em `localStorage`, como pedido).
- Sair confirmando pelo "←" descarta a partida salva.
- Seleção de quem perde não sobrevive ao reload.
- Pergunta pulada conta como usada; pular passa para a próxima categoria do rodízio.
- Categoria esgotada sai do rodízio; histórico todo esgotado recomeça sozinho, com aviso.
- Cores das categorias (usuário pediu uma cor por categoria e deixou a escolha comigo): tabela da
  seção 6. Chip de data vira branco.
