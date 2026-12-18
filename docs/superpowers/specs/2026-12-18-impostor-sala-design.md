# Impostor na sala (cada um no seu celular)

Data: 2026-12-18

## Intenção

Agora que o site tem servidor de salas (Cloudflare Durable Objects, ver
`2026-12-18-salas-chutometro-design.md`), os jogos antigos vão ganhar o modo "cada um no seu celular". O
Impostor é o primeiro: hoje o celular passa de mão em mão para distribuir as palavras, e o voto é ao vivo
("1, 2, 3 e já"). Na sala, cada um recebe a palavra no próprio celular e **vota no app**, e a revelação mostra
quem votou em quem.

O modo de 1 celular **continua existindo** (pedido do usuário). Sem código comentado: os dois modos são código
vivo, em arquivos separados, compartilhando o núcleo puro que já existe.

Este é também o segundo jogo de sala. As telas de sala do Chutômetro (entrar, código, nome, espera, membros,
erros, compartilhar) estão escritas dentro da página dele; elas saem para peças reaproveitáveis antes de o
Impostor usá-las. Quiz, Se passou e Paleta vão seguir o mesmo caminho depois.

## Regras do modo sala (definidas pelo usuário)

1. As regras do Impostor não mudam: todos recebem a palavra real, menos o impostor, que recebe a falsa e não
   sabe que é o impostor. Perguntas continuam ao vivo.
2. **Distribuição no celular de cada um**: o anfitrião começa a rodada e cada um vê a própria palavra.
3. **Votação no app, aberta pelo anfitrião** ("Hora de votar"), quando o grupo topar. É o "1, 2, 3 e já" de
   hoje. Escolhida entre "anfitrião abre" e "aberta desde o começo".
4. Cada um vota em segredo, tocando num nome e confirmando. Durante a votação todos veem quem já votou e quem
   falta.
5. A revelação acontece sozinha quando todos votam; o anfitrião pode "Revelar agora", com confirmação, como no
   Chutômetro.
6. **Revelação**: quem era o impostor, as duas palavras e um card por pessoa votada ("Beto · 3 votos") com
   **quem votou nele visível direto no card** (chips com os nomes). O usuário tinha pensado num pop-up ao tocar
   no card; aceitou a proposta de mostrar direto, sem toque extra. Abaixo, "Não votou: …".
7. **Alguém fica de fora**, opção A: o anfitrião escolhe quem fica de fora; o celular dessa pessoa mostra o par
   sorteado, "Outro par", "Escrever o meu" e a escolha do impostor (ou "Sortear"). Os outros veem "Ana tá
   escolhendo o par". Quem fica de fora não recebe palavra, não vota, não pode ser votado, e vê as palavras e o
   impostor a rodada toda, mas os votos só na revelação, como todo mundo.
8. Concordados pelo usuário (propostas minhas): **pode votar em si mesmo** (quem desconfia que recebeu a palavra
   diferente); **pode trocar o voto** até a revelação; **sem placar**, rodada atrás de rodada; quem entra na sala
   durante uma rodada **joga a partir da próxima**, e quem sai some na seguinte.

## Objetivos

1. Peças de sala reaproveitáveis (sessão + componentes) e o Chutômetro usando-as, sem mudar nada para quem
   joga.
2. Módulo de sala do Impostor (`GameModule`), com testes `node --test`.
3. Servidor conhecendo o Impostor.
4. Página `impostor/` com os dois modos: sala (novo) e um celular só (o de hoje, intacto).
5. `CLAUDE.md` atualizado (estrutura e "Como adicionar um jogo de sala").

## Não objetivos

- Placar, eliminação ou pontos por acertar o impostor.
- Cronômetro de conversa ou de votação.
- Mais de um impostor por rodada.
- Mudar o modo de 1 celular (regras, telas, copy) ou a prévia do Impostor na home.
- Lembrar o modo escolhido entre visitas.
- Teste de ponta a ponta (`server:smoke`) do Impostor: o smoke continua jogando o Chutômetro (call minha; o
  módulo tem testes próprios).
- Levar Quiz, Se passou ou Paleta para a sala (próximos trabalhos, que vão reaproveitar as peças daqui).

## Anti-objetivos (seria falha mesmo funcionando)

- **Segredo vazando pela rede.** Antes da revelação, o JSON que chega a um jogador não pode conter a palavra
  de outra pessoa, a palavra falsa (para quem não é o impostor), quem é o impostor, nem em quem alguém votou.
  "Esconder na tela" não basta: a visão do servidor filtra (ver Visão).
- **Qualquer diferença entre a tela do impostor e a dos outros**, inclusive na visão: nada de campo
  `isImpostor`, `role: 'impostor'` ou forma diferente do JSON. Só o texto da palavra muda.
- **Voto de uma rodada contando em outra** (ex.: voto que ficou na fila sem conexão). Toda ação leva a marca
  `turn`.
- **Escolha de quem fica de fora visível aos outros** antes da revelação (par, par escrito, impostor
  escolhido).
- **Refatoração mudando o Chutômetro** (comportamento, telas ou copy).
- **Modo de 1 celular quebrado ou alterado.**
- **Telas de sala duplicadas** entre Chutômetro e Impostor, ou código comentado para "desligar" um modo.
- Quem entrou no meio ficar preso esperando mais que a rodada atual.

## Restrições

- Todas as regras do `CLAUDE.md`: runes, `#lib/...` com extensão, `resolve`, tokens, `--tap-size`, `.stage` +
  `{#key}` + `screenIn`/`screenOut` (+ `settleTaps` onde a tela seguinte tem botão no mesmo lugar), copy no
  imperativo de "você".
- O que o servidor importa (`src/lib/sala/*.ts`, `module.ts` e regras dos jogos) não importa Svelte, `$app`,
  `#lib/components` nem JSON. O módulo recebe os pares por parâmetro; só `server/modules.ts` importa
  `impostorData`.
- Estado da partida em JSON puro (sem `undefined`, `Map`, `Date`): é salvo no storage da sala.
- Funções do módulo nunca lançam erro por causa de entrada da rede: ação inválida devolve `{ ok: false }`.
  (`dealRound` lança com menos de 3 jogadores; o módulo garante isso antes de chamar.)
- Adicionar `'impostor'` em `ROOM_GAME_IDS` é mudança compatível: **não** sobe `PROTOCOL_VERSION`. Salas
  salvas e clientes antigos continuam valendo. O CI publica o servidor antes do site.
- A sala só põe gente nova na partida no `start` (`room.ts`); `MAX_MEMBERS` = 12, igual ao `maxPlayers` do
  Impostor.

## Abordagens

### Reaproveitar as telas de sala (escolhida pelo usuário: 1)

1. **Classe de sessão + telas em componentes (escolhida).** Uma classe com runes cuida da conexão e do fluxo
   de entrada; as telas comuns viram componentes. Cada página continua dona do `.stage`/`{#key}`, do cabeçalho
   e das telas do jogo, e só monta as peças. Custo: mais arquivos; cada jogo ainda escreve umas 10 linhas para
   decidir a tela.
2. **Componente casca único com snippets.** Menos código por jogo, mas a casca decide transições e cabeçalho;
   o Impostor já precisa de algo diferente na espera ("alguém fica de fora") e o Paleta vai precisar de tempos,
   então cada jogo brigaria com a casca por mais props.
3. **Copiar a página do Chutômetro.** Umas 400 linhas duplicadas agora e de novo em cada jogo. Descartada.

### Rodadas do Impostor na sala (call minha, aceita sem objeção)

1. **Cada rodada é uma partida da sala (escolhida).** A partida termina na revelação (`isOver`), a sala vai para
   `ended`, e "Próxima rodada" é o `start` que a sala já tem. Quem entrou no meio entra na próxima e quem saiu
   some, sem mexer em `room.ts`. Número da rodada e pares usados passam pelo `carry`; quem fica de fora vai
   pelas `settings`.
2. **Rodadas dentro de uma partida.** Exigiria mudar o contrato da sala para encaixar gente nova entre rodadas.
   Descartada: mais trabalho no servidor sem ganho para quem joga.

## Design

### 1. Onde fica cada coisa

```
src/lib/sala/
  session.svelte.ts        # NOVO: SalaSession (conexão + fluxo de entrada), só do site
  ui/                      # NOVO: componentes de sala, só do site
    SalaEntrada.svelte     # início, código, nome, conectando, erro
    SalaEspera.svelte      # código grande, compartilhar, membros, ações do anfitrião
    SalaMembros.svelte     # quem tá na sala (+ "Tirar" para o anfitrião)
    SalaAvisos.svelte      # aviso da tela + "Esperando <anfitrião> voltar"
    SalaAguardando.svelte  # "…em andamento. Você entra na próxima."
src/lib/games/impostor/
  module.ts                # NOVO: createImpostorModule(data)
  sala.ts                  # NOVO (opcional): tipos do modo sala, se não couberem em types.ts
  ImpostorLocal.svelte     # NOVO: o conteúdo atual de routes/impostor/+page.svelte, movido
  ImpostorSala.svelte      # NOVO: o modo sala
src/routes/impostor/+page.svelte   # escolhe o modo e monta um dos dois
src/routes/chutometro/+page.svelte # passa a usar SalaSession + ui/
src/lib/sala/protocol.ts           # 'impostor' em ROOM_GAME_IDS
server/modules.ts                  # impostor: createImpostorModule(impostorData)
tests/impostor/module.test.ts      # NOVO, incluído em sala:test
```

A pasta `ui/` e os `*.svelte.ts` deixam claro o que é só do site; o resto de `src/lib/sala/` continua sendo
importado pelo servidor. Nomes exatos dos componentes e a divisão entre eles ficam com o builder; o requisito é
que nenhuma tela de sala exista duas vezes.

### 2. `SalaSession` (`#lib/sala/session.svelte.ts`)

Tira da página do Chutômetro tudo o que não é do jogo. Hoje isso está nas linhas ~25–325 de
`src/routes/chutometro/+page.svelte`.

**Opções do construtor**

- `gameId: RoomGameId`, `route` (caminho já resolvido, para o hash e o link de compartilhar), `minPlayers`
  (texto do aviso `not-enough`).
- `initialCarry?: () => unknown`: o que mandar no `carry` ao criar a sala (o Chutômetro passa o histórico salvo;
  o Impostor não passa nada).

**Estado e derivados**

- Hoje na página: `client`, tela local (`inicio | codigo | nome`), `fatal`, `lastCode`, `notice`, `joinName`,
  `creating`, `nameInput`, `codeInput`, `canShare`, `copied`.
- Derivados: `snapshot`, `view` (`client.game`), `me`, `host`, `isHost`, `hostName`, `inRoom`.
- `screen`, a tela da sala: `erro | inicio | codigo | nome | conectando | espera | aguardando | jogo | fim`.
  `jogo` = estágio `playing` com o celular na partida; `fim` = estágio `ended`. A página troca `jogo`/`fim`
  pelas telas do jogo.

**Ações**

`mount()` (lê o hash, detecta compartilhar; devolve a limpeza para o `onMount`), `connect`, `goHome`,
`openName`, `openCode`, `submitName`, `submitCode`, `leave`, `start`, `finish`, `removeMember` (com o
`confirm` de hoje), `send(gameAction)` (devolve `false` e põe "Sem conexão…" no aviso), `shareLink`,
`clearNotice`. `handleError` interno, igual ao de hoje (inclusive o `confirm` de `name-offline` e o `taken` que
sorteia outro código).

**Tela acesa**: a sessão garante `keepScreenOn()` enquanto `inRoom` (com `$effect` criado junto do componente,
ou um método que a página chama dentro de `$effect`; forma fica com o builder). Nenhum jogo deve precisar
lembrar disso.

### 3. Componentes (`#lib/sala/ui/`)

Recebem a sessão por prop. Copy e marcação **iguais às de hoje** no Chutômetro.

- **SalaEntrada**: as telas `inicio`, `codigo`, `nome`, `conectando`, `erro`. Recebe `intro: Snippet` (o card
  de abertura de cada jogo) e `extra?: Snippet` (botões a mais no início; o Impostor põe "Jogar num celular
  só").
- **SalaEspera**: estágio `lobby`. Código grande, "Compartilhar link", membros, avisos. Ações do anfitrião: por
  padrão "Começar" com a dica de mínimo; `actions?: Snippet` substitui (o Impostor põe "Começar" e "Alguém fica
  de fora"). Para quem não é anfitrião, "Esperando <nome> começar."
- **SalaMembros**: a lista "Quem tá na sala (N)" com os chips (anfitrião(ã), você, offline) e "Tirar".
- **SalaAvisos**: o card de aviso (`notice`) e o "Esperando <anfitrião> voltar".
- **SalaAguardando**: quem entrou durante a partida. Texto por prop (Chutômetro: "Partida em andamento. Você
  entra na próxima."; Impostor: "Rodada em andamento. Você entra na próxima.").

O Chutômetro fica com o `GameHeader` (chip "Reconectando…"/"Rodada N"), as telas `rodada`/`revelacao`/`fim`,
o `questionCard`, "Revelar agora", "Pular pergunta", "Encerrar partida" e o histórico no `localStorage`.

### 4. Módulo do Impostor (`src/lib/games/impostor/module.ts`)

`createImpostorModule(data: ImpostorData)`, reaproveitando `orientPair`, `dealRound`, `sameWord` e
`MAX_WORD_LENGTH` de `deal.ts`. `minPlayers: 3`, `maxPlayers: 12`. Os ids de jogador são os ids de lugar da
sala (o `dealRound` recebe ids no lugar de nomes; a tela traduz id → nome).

**Settings**: `{ outId: string | null }`, padrão `{ outId: null }`. `parseSettings` aceita só esse formato
(e `undefined` = padrão).

**Carry**: `{ round: number; used: string[] }`. `used` são as chaves dos pares já usados (par normalizado com
`trim` + minúsculas, em ordem alfabética: `"cr7|messi"`), para não depender da posição no `data.json`. Quando
todos os pares foram usados, `used` zera (como o baralho do modo local). `parseCarry` devolve sempre `null`: o
Impostor não recebe `carry` do celular.

**Estado** (JSON puro; nomes ficam com o builder)

```ts
interface ImpostorSalaState {
	phase: 'choosing' | 'talking' | 'voting' | 'reveal' | 'cancelled';
	round: number;
	/** Sobe a cada mudança que a tela mostra (par novo, distribuição, votação aberta). */
	turn: number;
	/** Na ordem de entrada da sala. */
	players: { id: string; name: string; left: boolean }[];
	outId: string | null;
	/** Par da rodada; em 'choosing', o par mostrado a quem está de fora. */
	pair: { real: string; fake: string } | null;
	impostorId: string | null;
	starterId: string | null;
	/** Quem votou → em quem. */
	votes: Record<string, string>;
	used: string[];
}
```

**start(players, settings, ctx)**

- `round = (carry?.round ?? 0) + 1`; `used = carry?.used ?? []`.
- Com `outId` entre os jogadores **e** pelo menos 4 jogadores: sorteia um par (consumido) e vai para
  `choosing`. Senão ignora `outId` (a tela já impede; isso só cobre corrida com alguém saindo).
- Sem ninguém de fora: sorteia o par, `orientPair`, `dealRound` com todos e impostor sorteado, e vai para
  `talking`.

**Ações** (todas com `turn`; `turn` diferente do atual é recusado)

| Ação | Quem | Fase | Efeito |
| --- | --- | --- | --- |
| `draw` | quem está de fora | `choosing` | Troca por outro par do baralho. O anterior fica consumido. |
| `deal { custom: { real, fake } \| null, impostor: id \| null }` | quem está de fora | `choosing` | Par mostrado (ou escrito, validado como hoje: não vazio, ≤ 32, diferentes por `sameWord`) e impostor escolhido entre quem recebe palavra (`null` = sortear). Distribui e vai para `talking`. Par escrito não mexe em `used`. |
| `cancel` | quem está de fora ou anfitrião | `choosing` | `cancelled`. |
| `open-vote` | anfitrião | `talking` | `voting`. |
| `vote { target }` | quem recebe palavra (não saiu) | `voting` | Grava ou troca o voto. `target` = alguém que recebe palavra e não saiu (pode ser a própria pessoa). Se todos os que recebem palavra e não saíram votaram, `reveal`. |
| `reveal` | anfitrião | `voting` | `reveal`. |

"Escrever o meu" e "Quem vai ser o impostor?" são passos só da tela de quem está de fora; o servidor recebe o
resultado numa ação só (`deal`).

**leave(state, id)** (desistência ou tirado pelo anfitrião)

- Marca `left` e apaga o voto dessa pessoa. Votos que ela recebeu ficam (aparecem na revelação com "saiu").
- `choosing` e quem saiu é quem está de fora, ou sobram menos de 3 recebendo palavra: `cancelled`.
- `talking`/`voting` e quem saiu é o impostor, ou sobram menos de 3 recebendo palavra: `reveal`. *Call minha:
  sem o impostor, não há o que adivinhar.*
- `voting` e todos os que sobraram já votaram: `reveal`.

**finish(state)** (contrato; a tela do Impostor não tem "Encerrar partida"): `choosing` → `cancelled`;
`talking`/`voting` → `reveal`.

**isOver**: `reveal` ou `cancelled`. **carry**: `{ round, used }`, com `round - 1` se a rodada foi cancelada
(rodada cancelada não conta). *Call minha.*

### 5. Visão (o que cada celular recebe)

```ts
interface ImpostorSalaView {
	phase: ImpostorSalaState['phase'];
	round: number;
	turn: number;
	players: { id: string; name: string; left: boolean; out: boolean; voted: boolean }[];
	/** 'out': está de fora; 'player': recebe palavra (impostor ou não, igual); 'watching': fora da rodada. */
	role: 'out' | 'player' | 'watching';
	starterId: string | null;
	myWord: string | null;
	myVote: string | null;
	/** Quem está de fora: sempre. Os outros: só em 'reveal'. */
	pair: { real: string; fake: string } | null;
	/** Quem está de fora: depois do `deal`. Os outros: só em 'reveal'. */
	impostorId: string | null;
	/** Só em 'reveal'. */
	votes: Record<string, string> | null;
}
```

- `role` nunca distingue o impostor; o JSON do impostor e o de outro jogador têm as mesmas chaves e só
  `myWord` muda (teste obrigatório: comparar as duas visões).
- Antes da revelação, `voted` é só um booleano; ninguém (nem quem está de fora) recebe `votes`.
- Em `choosing`, quem recebe palavra não vê par nem impostor; só sabe quem está escolhendo.

### 6. Telas

**Página `impostor/`**: `let mode = $state<'sala' | 'local'>('sala')`. `sala` monta `ImpostorSala`; `local`
monta `ImpostorLocal`. Cada componente tem o próprio `GameHeader`. Link com código (`impostor/#CÓDIGO`) cai
direto na sala.

**Início (uma tela só, `SalaEntrada` com `extra`)**

```
┌──────────────────────────────┐
│ Todo mundo recebe a mesma    │  card amarelo (cor do jogo)
│ palavra. Menos um, que nem   │
│ sabe disso.                  │
└──────────────────────────────┘
[ Criar sala ]                    rosa
[ Entrar com código ]             branco
[ Jogar num celular só ]          branco → mode = 'local'
```

*Call minha:* uma tela com três botões em vez de "escolha o modo" e depois "criar/entrar". O modo de 1
celular segue igual ao de hoje (setup com a lista global etc.); a seta do cabeçalho volta para a home, como
hoje.

**Espera (estágio `lobby`) e entre rodadas (estágio `ended`), anfitrião**

- "Começar" / "Próxima rodada" (rosa): manda `settings { outId: null }` e depois `start`.
- "Alguém fica de fora" (branco), só com 4+ pessoas na sala (senão desabilitado, com a dica "Precisa de 4
  pessoas pra alguém ficar de fora."): tela local "Quem fica de fora?" com um botão por pessoa e "Cancelar".
  Tocar num nome manda `settings { outId }` e depois `start`.
- `settings` vai sempre antes de `start`, para a escolha de uma rodada não vazar para a seguinte (as settings
  ficam guardadas na sala).

**Escolhendo o par (`choosing`)**

- Quem está de fora: as telas de hoje (`preview`, `custom`, `pick-impostor`), no próprio celular, sem passo de
  passar o celular. "Outro par" manda `draw`; "Usar esse par"/"Escrever o meu" seguem para a escolha do
  impostor; o "Começar com <nome> de impostor" ou "Sortear" mandam `deal`. "Cancelar" manda `cancel`.
- Os outros: card "Ana tá escolhendo o par." O anfitrião tem "Cancelar rodada" (com confirmação).

**Conversa (`talking`)**

- Quem recebe palavra: card **branco** igual para todos: "Sua palavra", a palavra em `--text-display`
  (`overflow-wrap: anywhere`), e "Beto começa perguntando." Abaixo, quem está de fora, se houver ("Ana tá de
  fora nessa.").
- Quem está de fora: "Você tá de fora." + as duas palavras + quem é o impostor + quem começa.
- Anfitrião: "Hora de votar" (rosa).

**Votação (`voting`)**

- Quem recebe palavra e ainda não votou: "Quem é o impostor?" + um botão por pessoa que recebe palavra (com
  "você" no próprio nome). Tocar seleciona; aparece "Votar em <nome>" (rosa). Um toque errado não decide
  sozinho (como a escolha do impostor no modo local).
- Depois de votar: "Você votou em Beto." + "Trocar voto" (volta para a seleção).
- Todos: "Já votaram (3/5)" com ✓/… por pessoa (como "Já chutaram" no Chutômetro).
- Anfitrião: "Revelar agora" (amarelo) enquanto falta alguém, com `confirm` listando quem falta ("Revelar agora?
  Edu ainda não votou.").
- Quem está de fora: o mesmo status de quem já votou; não vê os votos.

**Revelação (`reveal`, estágio `ended`)**

```
┌ O impostor era ────────────┐
│ BETO                       │  card amarelo, nome em --text-display
│ Palavra da galera: Messi   │
│ Palavra do impostor: CR7   │
└────────────────────────────┘
┌────────────────────────────┐
│ Beto  [impostor]   3 votos │  card branco; o do impostor com Chip de destaque
│ [Ana] [Caio] [Duda]        │  Chips com quem votou
├────────────────────────────┤
│ Ana                 1 voto │
│ [Beto]                     │
└────────────────────────────┘
Não votou: Edu
Ana ficou de fora e escolheu o par.
[ Próxima rodada ]  [ Alguém fica de fora ]   (anfitrião)
Esperando <anfitrião> começar a próxima.      (os outros)
Quem tá na sala …
```

- Ordem: mais votado primeiro; empate na ordem de entrada. Aparecem quem recebeu voto **e sempre o impostor**,
  mesmo com 0 votos ("Beto [impostor] · 0 votos"). *Call minha.*
- Quem saiu durante a rodada aparece com "saiu".
- Revelado sem votação (o impostor saiu): o card de cima diz que o impostor saiu e mostra as palavras; sem
  cards de votos.

**Rodada cancelada (`cancelled`, estágio `ended`)**: "Rodada cancelada." + os mesmos botões do anfitrião.

**Quem entrou durante a rodada**: `SalaAguardando` ("Rodada em andamento. Você entra na próxima.").

**Cabeçalho**: chip "Reconectando…" ou "Rodada N"; `confirmLeave` durante a rodada para quem está nela, com
"Sair da sala? Você sai da rodada também."

### 7. Servidor e registro

- `ROOM_GAME_IDS = ['chutometro', 'impostor']`. `PROTOCOL_VERSION` não muda.
- `server/modules.ts`: `impostor: createImpostorModule(impostorData)`.
- `npm run server:types` só se o `wrangler.jsonc` mudar (não deve mudar).
- Registro em `src/lib/games/index.ts` e prévia da home: sem mudança.

### 8. CLAUDE.md

- Estrutura: `session.svelte.ts`, `sala/ui/`, `impostor/module.ts`, `ImpostorLocal`/`ImpostorSala`, `tests/impostor/`.
- "Como adicionar um jogo de sala", passo 4: usar `SalaSession` e `#lib/sala/ui/`, nunca reescrever as telas de
  sala.
- Uma linha para jogos com os dois modos: modelo é o Impostor (componente por modo, núcleo puro compartilhado).
- `sala:test` inclui `tests/impostor/`.

## Calls minhas (não decididas pelo usuário)

- Pasta `src/lib/sala/ui/` para os componentes; sessão em `session.svelte.ts`.
- Tela de início com três botões, incluindo "Jogar num celular só".
- Pares usados identificados por chave de texto, não por índice.
- Rodada cancelada não conta no número da rodada.
- Impostor saindo (ou sobrando menos de 3) revela na hora.
- Revelação mostra quem recebeu voto e sempre o impostor; mais votado primeiro.
- `server:smoke` continua só no Chutômetro.
- Confirmação de "Revelar agora" com `confirm`, como no Chutômetro.
- Palavra sempre visível na tela de quem recebe (sem botão de esconder): cada um segura o próprio celular, e o
  "Já vi, esconder" existia por causa do passar o celular.
- Jogador offline conta como quem ainda não votou: a revelação automática espera por ele, e o anfitrião usa
  "Revelar agora". O anfitrião pode tirá-lo da sala, o que cai no `leave`.
- Quem está de fora não abre a votação nem revela (a menos que seja o anfitrião).

## O que fica para o builder

- Nomes exatos de tipos, fases, ações e componentes; divisão fina entre os componentes de `ui/`.
- Como a sessão liga a tela acesa (efeito no construtor ou chamado pela página).
- Copy final das telas novas, no tom do `CLAUDE.md`.
- Detalhes de CSS dentro dos tokens.
- Como reaproveitar a marcação de `preview`/`custom`/`pick-impostor` entre `ImpostorLocal` e `ImpostorSala`
  (snippets copiados ou componentes pequenos), desde que o modo local não mude.

## Ordem de entrega

1. `SalaSession` + `ui/`, Chutômetro migrado. `check`, `build`, `sala:test`, `server:smoke` local e uma partida
   no navegador com 2 abas. Commit.
2. Módulo do Impostor com testes primeiro (`tests/impostor/module.test.ts`). Commit.
3. Servidor: `ROOM_GAME_IDS` e `MODULES`. Commit.
4. Página: `ImpostorLocal` (conteúdo atual movido, sem mudança) e `ImpostorSala`. Commit.
5. `CLAUDE.md`. Commit.

## Verificação

- `npm run check`, `npm run build`, `npm run sala:test` (com os testes novos), `npm run previews:test`,
  `npm run server:check` passam; `build/impostor/index.html` existe.
- Testes do módulo cobrem, no mínimo: rodada sem ninguém de fora (1 impostor, palavras certas, `starter` entre
  quem recebe); visões do impostor e de outro jogador com as mesmas chaves e sem segredo; quem está de fora
  (sem palavra, sem voto, não votável, `draw` consome, par escrito validado, impostor escolhido recebe a falsa);
  votação (voto em si mesmo, troca de voto, revelação automática, "Revelar agora" só do anfitrião, `turn`
  velho recusado); `leave` nos casos acima; `carry` (rodada sobe, par não repete até acabar o baralho, rodada
  cancelada não conta); `parse*` recusando lixo.
- No navegador, com `npm run server:dev` e 4+ abas (ou celulares na rede de casa):
  - Chutômetro igual a antes: criar, entrar com código e por link, nome repetido, tirar, sair, reconectar,
    jogar de novo.
  - Impostor sala: rodada normal até a revelação; impostor com a mesma tela dos outros; votação aberta pelo
    anfitrião; troca de voto; revelação automática e "Revelar agora"; cards de votos com os nomes.
  - Alguém de fora: só o celular dessa pessoa vê o par; "Outro par", par escrito, impostor escolhido; ela não
    vota nem aparece para voto.
  - Alguém entrando no meio joga a próxima; alguém saindo some na próxima; impostor saindo revela.
  - Modo "Jogar num celular só" igual a hoje.
