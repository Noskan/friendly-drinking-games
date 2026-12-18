# Salas no servidor + Chutômetro

Data: 2026-12-18

## Intenção

O site passa a ter **servidor**: salas em tempo real onde cada pessoa joga no próprio celular. O primeiro
jogo a usar é o **Chutômetro**, ideia do usuário: uma variação do Se passou em que todo mundo chuta um
número em segredo, ao mesmo tempo, e no fim da rodada uma régua mostra os chutes e a resposta certa. Perde
vida quem ficou mais longe.

O usuário decidiu colocar o servidor "de uma vez" no projeto, e não só para o Chutômetro: o Paleta (placar
único, tempos escolhidos por quem cria, jogar de novo na mesma sala) e o futuro Não sobre também vão usar
salas. Por isso a sala é **genérica** e o jogo é um módulo encaixado nela. O pedido explícito do usuário foi
a estrutura que deixe os jogos antigos mais fáceis de refatorar depois.

O site continua estático no GitHub Pages. O servidor fica na Cloudflare, separado.

## Regras do Chutômetro (definidas pelo usuário)

1. Uma pergunta com resposta numérica aparece em todos os celulares. Cada pessoa viva chuta um número no
   próprio celular, em segredo, e envia.
2. Durante a rodada, todo mundo vê a lista de quem já enviou e quem falta (sem os valores).
3. Quando o último vivo envia, a rodada revela sozinha: todos os celulares mostram a régua com os chutes de
   cada um e a resposta certa.
4. O anfitrião pode **"Revelar agora"** com gente faltando. O botão pede confirmação num popup ("tem
   certeza?"). Quem não enviou conta como o mais longe.
5. Cada um começa com **3 vidas**. Perde 1 vida quem ficou **mais longe da resposta** (diferença absoluta).
   Ex.: chutes 100, 120, 116, 116, 112 e resposta 116: perde o 100 (errou 16), não o 120 (errou 4).
6. Empate no mais longe: **todos os empatados perdem** 1 vida.
7. Exceção do usuário: no 1x1, empate não tira vida de ninguém. Generalizado (proposta aceita): **se todos os
   vivos empatam como mais longe, ninguém perde**. Isso também impede que a partida acabe sem vencedor.
8. O último vivo ganha.

Consequência das regras 4 e 6: com gente sem enviar, só quem não enviou perde (todos empatados no "mais
longe"); quem chutou pior escapa naquela rodada. Se ninguém enviou, todos empatam e ninguém perde.

## Regras da sala (combinadas na conversa)

- Quem cria a sala é o **anfitrião** e também joga. Só ele toca "Começar", "Revelar agora", "Próxima
  pergunta" e "Jogar de novo".
- A sala tem um **código** e um **link** para mandar no grupo. Cada um entra pelo link ou digitando o código
  e põe o próprio nome uma vez (o celular lembra).
- Sala de espera com a lista de quem entrou. Começa com **2 a 12** pessoas.
- Celular que bloqueou a tela, perdeu a internet ou recarregou a página **volta para o mesmo lugar**, com as
  mesmas vidas.
- **"Jogar de novo" mantém a sala e as pessoas** (essencial para o usuário; hoje o Paleta exige código novo a
  cada partida).
- Quem foi eliminado continua na sala vendo a régua, sem chutar.
- Atrasados (chegar com a partida em andamento): fora do escopo por agora (ver "Calls minhas").
- O anfitrião pode **tirar alguém da sala** e **encerrar a partida**, os dois com confirmação (escolha do
  usuário, para quem foi embora sem tocar em "Sair" não travar a partida).

## Objetivos

1. Servidor na Cloudflare (Workers + Durable Objects, biblioteca PartyServer) com deploy automático pelo CI.
2. Camada de **sala genérica**: código, entrada, nomes, anfitrião, reconexão, presença, jogar de novo,
   limpeza de sala velha. Independente de jogo.
3. Contrato de **módulo de jogo**: estado, ações, o que cada celular pode ver. O Chutômetro é o primeiro.
4. Jogo Chutômetro completo, com card na home.
5. Cliente reutilizável no site (classe com runes) para qualquer jogo de sala.
6. Funções puras (regras da sala e do Chutômetro) testadas com `node --test`.

## Não objetivos

- Migrar o Paleta, o Não sobre ou outro jogo para salas. O contrato de módulo é **conferido no papel**
  contra eles (ver "Conferência do contrato"), mas nada deles é implementado.
- Trocar de jogo dentro da mesma sala.
- Entrar com a partida em andamento.
- Tempo por rodada no Chutômetro.
- Conta, login ou proteção contra trapaça além de esconder os chutes (é jogo de amigos).
- Domínio próprio para o servidor.
- Troca de anfitrião ("Assumir a sala"): deixada de lado pelo usuário por enquanto.
- Sincronizar histórico de perguntas entre celulares.

## Anti-objetivos (seria falha mesmo funcionando)

- **Chute de alguém visível antes da revelação**, em qualquer celular, nem pelas ferramentas do navegador:
  o servidor nunca manda o valor de um chute antes de revelar.
- **Partida travada por um celular**: tela bloqueada ou rede caindo de um jogador não podem parar o jogo de
  todo mundo sem saída (o anfitrião tem "Revelar agora", "Tirar da sala" e "Encerrar"). O anfitrião sumido
  para a sala até ele voltar: limitação aceita enquanto não há troca de anfitrião.
- **Celulares discordando** do estado da partida (vidas, pergunta, quem perdeu).
- **Tirar vida por toque acidental** do anfitrião.
- **Site e servidor de versões diferentes quebrando em silêncio** (são dois deploys separados).
- **Reload expulsar alguém da sala** ou criar uma pessoa duplicada.
- **Gastar dinheiro**: tudo cabe no plano grátis da Cloudflare; sala parada não pode ficar acordada.

## Restrições

- Todas as regras do `CLAUDE.md` no site: runes, `#lib/...` com extensão, `resolve`, tokens de `app.css`,
  `--tap-size`, `.stage` + `{#key}` + `screenIn`/`screenOut`, `prerender`/`trailingSlash` herdados, copy no
  tom do projeto.
- O site é pré-renderizado: código da sala, nome e id do celular só são lidos no navegador.
- Plano grátis da Cloudflare (verificado em 2026-12): 100 mil requisições por dia em Durable Objects,
  mensagens WebSocket recebidas contam 1 a cada 20, só Durable Objects com SQLite, hibernação sem custo de
  duração. Timers (`setTimeout`/`setInterval`) impedem a hibernação: usar **alarme** do Durable Object.
- Conta Cloudflare do usuário: subdomínio `lucascbernardoni.workers.dev`. Secrets já criados no GitHub
  (Actions, repository secrets): `CLOUDFLARE_API_TOKEN` e `CLOUDFLARE_ACCOUNT_ID`.
- Dependências novas aceitas: `partyserver` e `wrangler` (dev), `partysocket` (site),
  `@cloudflare/workers-types` se o `wrangler types` não bastar. Versões em 2026-12-18: partyserver 0.5.10,
  partysocket 1.3.0, wrangler 4.176.0.

## Abordagens

**Serviço (usuário escolheu Cloudflare)**

1. **Cloudflare Workers + Durable Objects com PartyServer (escolhida).** Uma sala é um objeto no servidor com
   o estado em memória e persistido no storage dele. Esconde os chutes até revelar, relógio único, lógica em
   TypeScript compartilhada com o site, grátis sem pausar, sala parada hiberna.
2. Firebase Realtime Database. Sem código de servidor, mas a lógica fica nos celulares (o do anfitrião vira
   juiz), os chutes ficam legíveis no banco antes da hora, e código no servidor exige plano pago. Descartada.
3. Convex. Funções TypeScript no servidor, mas o modelo é banco reativo: sala vira documento guardado que
   precisa de faxina. Descartada.
4. Supabase. Projeto grátis pausa depois de uma semana sem uso: cairia pausado na noite do jogo. Descartada.

**Juntar os chutes**: passar um celular só (sem servidor) foi oferecido e recusado pelo usuário.

**Estrutura da sala (usuário pediu a que melhor estrutura o código para refatorar os jogos antigos)**

1. **Sala genérica + módulo de jogo (escolhida).** A parte trabalhosa (entrada, reconexão, jogar de novo) é
   escrita uma vez; cada jogo vira um módulo. Risco: desenhar o contrato com um jogo só; mitigado pela
   conferência no papel.
2. Servidor só do Chutômetro, generalizar depois. Mais rápido agora, mas a sala seria refeita por jogo.
   Descartada.
3. Servidor só repassa mensagens, lógica no celular do anfitrião. Os chutes passariam pelo anfitrião e a tela
   dele bloqueada pararia o jogo. Descartada.

## Design

### 1. Visão geral

```
GitHub Pages (site estático)              Cloudflare (Worker "rodada-salas")
┌────────────────────────────┐   WSS   ┌────────────────────────────────────┐
│ chutometro/  (página)      │ ──────► │ /parties/sala/<CÓDIGO>             │
│  SalaClient (runes)        │ ◄────── │  Durable Object "Sala" (1 por sala)│
│  partysocket               │ estado  │   room.ts (puro)  + módulo do jogo │
└────────────────────────────┘ filtrado└────────────────────────────────────┘
          ▲                                         ▲
          └──── src/lib/sala/*, src/lib/games/chutometro/* (código puro compartilhado)
```

- O servidor é **autoritativo**: o estado da sala e da partida só muda no Durable Object.
- O cliente manda **ações**; o servidor responde com o **estado inteiro já filtrado para aquela pessoa**
  (snapshot) a cada mudança. Snapshot em vez de eventos porque reconexão vira "recebe o snapshot de novo",
  sem ressincronizar histórico de eventos. O estado é pequeno (≤ 12 pessoas).
- O Durable Object é fino: guarda o estado, chama funções **puras** que calculam o próximo estado e o que
  cada um vê, persiste e envia. Toda regra fica testável com `node --test`.

### 2. Onde fica cada coisa

```
server/
  index.ts              # Worker: checa origem e versão, roteia com routePartykitRequest
  sala.ts               # class Sala extends Server (PartyServer): fino, sem regra de jogo
  wrangler.jsonc        # nome "rodada-salas", binding/migração do Durable Object Sala (SQLite)
  tsconfig.json         # tipos do Workers; inclui server/ e os módulos puros de src/lib usados
src/lib/sala/
  protocol.ts           # versão do protocolo, mensagens cliente↔servidor, tipos do snapshot
  room.ts               # regras puras da sala (entrar, sair, anfitrião, começar, jogar de novo)
  module.ts             # contrato GameModule
  modules.ts            # registro gameId → módulo (só chutometro)
  code.ts               # gerar/normalizar código de sala
  client.svelte.ts      # SalaClient: conexão (partysocket) + estado reativo para as páginas
  identity.ts           # id do celular e nome salvos no localStorage
src/lib/games/chutometro/
  types.ts              # estado, ações e visão do Chutômetro
  rules.ts              # puro, sem JSON: quem perde, parse do chute, régua
  module.ts             # GameModule do Chutômetro (recebe as perguntas por parâmetro)
  Regua.svelte          # a régua da revelação
src/routes/chutometro/+page.svelte
tests/sala/*.test.ts
tests/chutometro/*.test.ts
```

- O código puro compartilhado **não importa** Svelte, `$app/*` nem JSON (para rodar no Node e no Worker).
  As perguntas entram por parâmetro; quem importa o `data.json` é o `server/` (o bundler do wrangler
  empacota JSON).
- O `server/` usa os módulos de `src/lib` pelo alias `#lib/...` se o bundler do wrangler resolver os
  subpath imports do `package.json`; se não, pelo `alias` do `wrangler.jsonc`. O `npm run check` continua
  olhando só `src` (o `svelte-check` não conhece os tipos do Workers); o servidor ganha o próprio check.
- Scripts novos no `package.json` (nomes são call do builder): rodar o servidor local, checar tipos do
  servidor, testes de sala e do Chutômetro, deploy manual.

### 3. Conexão, código e identidade

- **Código da sala**: 4 letras do alfabeto do Paleta (`CODE_ALPHABET`, sem I e O), sorteadas no celular de
  quem cria. 24⁴ ≈ 330 mil códigos. Digitação aceita minúsculas, espaços e hífens.
- **URL do Durable Object**: `wss://rodada-salas.lucascbernardoni.workers.dev/parties/sala/<CÓDIGO>`. Uma
  sala = `idFromName(código)`.
- **Link da sala**: `chutometro/#ABCD`, como o Paleta (hash lido só no navegador). Reload mantém o hash e
  volta para a sala.
- **Criar vs entrar**: o cliente conecta com `create=<gameId>` na query para criar. Se a sala já existe
  (colisão de código), o servidor responde `taken` e o cliente sorteia outro código, sem a pessoa perceber.
  Sem `create`, sala inexistente responde `not-found` ("Essa sala não existe. Confira o código.").
- **Id do celular**: um id aleatório salvo no `localStorage` (`rodada:cliente`), passado como `id` do
  partysocket. É a identidade da pessoa na sala: reconexão e reload com o mesmo id voltam para o mesmo
  lugar. Duas abas com o mesmo id: vale a conexão mais nova.
- **Nome**: salvo no `localStorage` (`rodada:nome`), pré-preenchido; máximo `MAX_NAME_LENGTH` (20). Nome
  repetido na sala (ignorando maiúsculas) é recusado com aviso, **exceto** se o lugar com esse nome está
  desconectado: aí o celular pergunta "Já tem um Beto na sala, desconectado. É você?" e, confirmando, assume
  o lugar (com vidas e chute já enviado). Cobre quem abriu o link no navegador do WhatsApp e depois no
  Safari, aba anônima ou celular emprestado. Se o dono antigo reconectar, vale o mais novo e o antigo vê
  "Seu lugar foi assumido em outro aparelho.". Risco aceito: alguém se passar por outro e ver o chute
  *dele* (é jogo de amigos; o chute dos outros continua escondido).
- **Versão do protocolo**: `PROTOCOL_VERSION` em `protocol.ts`, mandada na query. Diferente da do servidor:
  erro `version` ("O site atualizou. Recarregue a página."). Mudança incompatível no protocolo ou no formato
  do estado salvo sobe a versão.
- **Origem**: o Worker só aceita conexão vinda do site (`https://lucascbernardoni1.github.io`) e, em dev,
  de `localhost` e IPs da rede local (lista por variável de ambiente do Worker). Não é segurança forte, só
  evita uso por outros sites.
- **Endereço do servidor no site**: variável pública no build (ex.: `PUBLIC_SALA_HOST`), com padrão para o
  servidor local em dev. Não é segredo: pode ficar escrita no workflow.
- **Reconexão**: o partysocket reconecta sozinho. A página mostra um aviso discreto ("Reconectando…")
  enquanto estiver fora, e o snapshot que chega ao reconectar põe a tela no lugar.
- **Tela acesa**: o tempo todo dentro da sala (espera, partida e placar), a página pede `wakeLock` como o
  Paleta (o código do Paleta vira um util compartilhado). Celular de tela bloqueada derruba a conexão; manter
  acesa evita a maior parte das quedas.

### 4. Sala genérica (`room.ts`, puro)

Estado (forma ilustrativa; nomes são call do builder):

```ts
interface RoomState {
	v: number;                 // versão do formato salvo
	code: string;
	gameId: GameId;            // fixo na criação
	stage: 'lobby' | 'playing' | 'ended';
	hostId: string;
	members: Member[];         // ordem de entrada
	game: unknown | null;      // estado do módulo durante/depois da partida
	carry: unknown;            // o que o módulo guarda entre partidas (ex.: perguntas já usadas)
	settings: unknown;         // escolhas do anfitrião para a próxima partida (Chutômetro: nenhuma)
	lastActivity: number;
}
interface Member {
	id: string;
	name: string;
	connected: boolean;
	waiting: boolean;          // entrou com a partida em andamento: joga a partir da próxima
}
```

Regras:

- **Entrar**: em `lobby` ou `ended`, vira membro (até 12). Em `playing`, vira membro com `waiting` (vê uma
  tela "Partida em andamento. Você entra na próxima."), sem participar da partida atual.
- **Começar / Jogar de novo** (só anfitrião): participam **todos os membros**, conectados ou não, inclusive
  quem estava esperando (que deixa de esperar). Mínimo 2, máximo 12. No celular, "desconectado" quase sempre
  é tela bloqueada ou uma ida rápida ao WhatsApp, não alguém que foi embora: deixar essa pessoa de fora da
  partida inteira seria injusto.
- **Sair da sala** (botão, com confirmação durante a partida): na espera, sai da lista. Na partida, o módulo
  trata como desistência (no Chutômetro: eliminado na hora).
- **Desconectar** (sem tocar em sair) não tira ninguém: a pessoa continua na partida e volta ao reconectar.
- **Tirar da sala** (só anfitrião, qualquer momento, com `confirm()`: "Tirar o Beto da sala?"): o mesmo que
  a pessoa tocar em "Sair" (na partida, desistência). Libera o nome. Se a pessoa tirada ainda estiver
  conectada, vê "Você saiu da sala." com opção de entrar de novo (como recém-chegada). Serve para quem foi
  embora sem sair e para o caso em que só sobram vivos desconectados (todos empatam, ninguém perde e a
  partida não acabaria).
- **Encerrar partida** (só anfitrião, durante a partida, com `confirm()`: "Encerrar a partida agora? O
  placar fica como está."): o módulo fecha a partida no estado atual e `stage` vira `ended`, com placar
  final e "Jogar de novo".
- **Anfitrião sumido**: o anfitrião é sempre quem criou a sala; não há troca. Se ele some, a sala espera ele
  voltar (os outros veem "Esperando a Ana voltar" quando ele está desconectado). Troca de anfitrião
  ("Assumir a sala") foi proposta e **deixada de lado pelo usuário** por enquanto; a tela acesa reduz o
  problema.
- **Escolhas da partida** (`settings`): o anfitrião pode mudar na espera e no placar, antes de "Jogar de
  novo". O Chutômetro não tem nenhuma; a vaga existe para o Paleta (modo, rodadas, tempos) e o Não sobre
  (tempo) não exigirem mudar o protocolo depois.
- **Fim da partida**: quando o módulo diz que acabou, `stage` vira `ended`; o placar fica visível até o
  anfitrião tocar "Jogar de novo".
- **Limpeza**: sala sem nenhuma atividade por **12 h** é apagada do storage.
- **Alarme**: só para a limpeza (o Durable Object tem um alarme só; ganchos de tempo futuros vão disputar o
  mesmo, pegando o horário mais próximo). Nada de `setTimeout`.
- **Persistência**: todo estado novo é salvo no storage do Durable Object; ao acordar (hibernação, deploy),
  `onStart` relê. A conexão guarda só o id do membro (`connection.setState`, limite de 2 KB).

### 5. Contrato do módulo (`module.ts`)

Forma ilustrativa (nomes e assinaturas exatas são call do builder):

```ts
interface GameModule<State, Action, View, Carry, Settings> {
	id: GameId;
	minPlayers: number;
	maxPlayers: number;
	/** Escolhas padrão da partida e validação das que vêm da rede. */
	defaultSettings(): Settings;
	parseSettings(raw: unknown): Settings | null;
	/** Estado inicial da partida com os participantes. `carry` vem da partida anterior na mesma sala. */
	start(
		players: { id: string; name: string }[],
		settings: Settings,
		ctx: { rng: Rng; now: number; carry: Carry | undefined }
	): State;
	/** Valida e aplica uma ação. Ação inválida devolve um erro curto e não muda nada. */
	act(state: State, by: { id: string; isHost: boolean }, action: Action, ctx: { rng: Rng; now: number }):
		{ ok: true; state: State } | { ok: false; reason: string };
	/** Desistência (tocou em "Sair da sala" ou foi tirado pelo anfitrião durante a partida). */
	leave(state: State, playerId: string): State;
	/** Encerrar agora (anfitrião): fecha a partida no estado atual, com placar. */
	finish(state: State): State;
	/** O que esta pessoa pode ver. É aqui que segredos ficam de fora. */
	view(state: State, viewerId: string): View;
	isOver(state: State): boolean;
	/** O que levar para a próxima partida na mesma sala. */
	carry(state: State): Carry;
	/** Valida a forma de uma ação vinda da rede (o cliente pode mandar qualquer coisa). */
	parseAction(raw: unknown): Action | null;
}
```

- Tempo e aleatoriedade entram por `ctx` (testes determinísticos, como o `Rng` injetável do Se passou).
- O snapshot que cada celular recebe é: dados da sala (código, membros com presença, anfitrião, `stage`) +
  `view` do módulo para aquela pessoa.

**Conferência do contrato** (no papel, nada implementado):

- **Paleta com sala**: cada rodada tem tempos fixos. Precisaria de um gancho de tempo no módulo (ex.:
  `nextWakeAt(state)` + `onTime(state, now)`) para o servidor trocar de fase no alarme, e de mandar a hora do
  servidor no snapshot para os celulares desenharem o cronômetro. É **acréscimo** ao contrato: o Chutômetro
  não precisa e não implementa.
- **Não sobre**: timer de 1 min (mesmo gancho de tempo), respostas visíveis a quem ainda não enviou (`view`
  por pessoa resolve), votação (ações comuns). Cabe.
- **Escolhas do anfitrião** (modo, rodadas e tempos do Paleta; tempo do Não sobre): cabem em `settings`, que
  já existe no estado e no protocolo.
- **Trocar de jogo na mesma sala** (futuro): `gameId` deixaria de ser fixo; o resto da sala não muda.

### 6. Módulo do Chutômetro

**Perguntas**: as do Se passou (`se-passou/data.json`, 160 perguntas, 8 categorias), sorteadas pelo
servidor com o mesmo `drawQuestion` (rodízio de categorias, sem repetir).

**Histórico** (call minha): o histórico fica no `carry` da sala (não repete pergunta entre partidas da mesma
sala). Além disso, o anfitrião manda na criação o histórico do Se passou salvo no celular dele
(`rodada:se-passou:history`, mesmo formato), e o servidor devolve o histórico atualizado só na visão do
anfitrião, que o grava de volta. Motivo: é o mesmo banco e quase sempre o mesmo grupo; pergunta que o grupo
já viu no Se passou estraga uma rodada do Chutômetro. Se o anfitrião mudar, o histórico continua na sala.

Estado (ilustrativo):

```ts
interface ChutometroState {
	phase: 'guessing' | 'revealed' | 'end';
	players: { id: string; name: string; lives: number; eliminatedRound: number | null; left: boolean }[];
	round: number;
	questionId: string;
	guesses: Record<string, number>;   // só de quem enviou; nunca sai na view antes de revelar
	result: RoundResult | null;        // calculado na revelação
	history: SePassouHistory;
	restarted: boolean;                // histórico recomeçou nesta pergunta (aviso como no Se passou)
}
```

Ações:

- `guess { value }`: só vivo, só em `guessing`, só uma vez (enviado = travado, como o "Travar" do Paleta).
  Quando todos os vivos enviaram, revela sozinho.
- `reveal` (anfitrião, em `guessing`): revela com quem enviou; os outros contam como mais longe.
- `skip` (anfitrião, em `guessing`): troca a pergunta sem contar rodada e zera os chutes (pergunta ruim ou
  alguém sabe de cor), como no Se passou. Confirmação simples se alguém já enviou.
- `next` (anfitrião, em `revealed`): próxima rodada, ou `end` se sobrou 1 vivo.
- Desistência (`leave`): a pessoa vira eliminada na hora (`eliminatedRound` = rodada atual). Se com isso
  todos os vivos restantes já enviaram, revela; se sobrou 1 vivo, a partida acaba.
- Encerrar (`finish`): vai para `end` sem revelar a rodada em andamento. Placar: vivos na frente, ordenados
  por vidas (mesmas vidas empatam, o "Empate entre…" do `FinalScoreboard` já existe); depois eliminados por
  rodada de eliminação.

**Quem perde** (`rules.ts`, puro):

```
distância(p) = |chute(p) − resposta|, ou ∞ se não enviou
maior = max(distância dos vivos)
perdedores = vivos com distância = maior
se perdedores = todos os vivos → ninguém perde
```

- Comparação exata: chutes e respostas têm no máximo 2 casas decimais; comparar em centésimos inteiros
  (`Math.round(x * 100)`) para `0.1 + 0.2` não decidir quem perde.
- Vida zerada: `eliminatedRound = round`. Mais de um pode sair na mesma rodada; nunca todos (regra do empate
  geral). Fim quando sobra 1 vivo.
- **Placar final**: `FinalScoreboard`. Vencedor primeiro; depois por rodada de eliminação (mais tarde =
  melhor); quem saiu na mesma rodada empata (o ranking 1, 1, 3 já existe). Texto como no Se passou ("♥ 2
  sobrando", "saiu na rodada 5").

**Chute digitado**: campo de texto com teclado numérico (`inputmode="decimal"`). Vírgula é decimal e ponto é
separador de milhar (pt-BR): "8.849" = 8849, "13,29" = 13,29. Embaixo do campo, prévia formatada do que vai
ser enviado ("Seu chute: 8.849 m"), para a pessoa ver como foi entendido. Até 2 casas decimais; número
inválido não envia.

**Visão de cada pessoa**:

- Em `guessing`: pergunta, categoria, unidade, vidas de todos, lista "já chutou / falta", e **só o próprio
  chute**. Resposta e chutes alheios não saem do servidor.
- Em `revealed`/`end`: tudo, inclusive a resposta, todos os chutes, distâncias e quem perdeu.

### 7. Telas (`chutometro/+page.svelte`)

Fluxo: **início** (Criar sala / Entrar com código) → **nome** (se não tiver salvo, ou para trocar) → **sala
de espera** → **rodada** → **revelação** → … → **fim** → (Jogar de novo) → **rodada**.

Sala de espera:

```
┌ ← │ Chutômetro ┐
┌──────────────────────────┐
│ Sala  K Q U W            │   código grande, botão Compartilhar link
│ [ Compartilhar link ]    │
└──────────────────────────┘
Quem tá na sala (4)
  Ana (anfitriã)  Beto  Carla  Davi•(offline)
[ Começar ]          ← só anfitrião; nos outros: "Esperando a Ana começar"
```

Rodada:

```
┌ ← │ Chutômetro │ Rodada 3 ┐
┌──────────────────────────┐
│ [História]               │
│ Quanto tempo durou a     │
│ Guerra dos Cem Anos?     │
└──────────────────────────┘
  [   116   ] anos  [Enviar]
  Seu chute: 116 anos
Já chutaram (3/5)
  ✓ Ana  ✓ Beto  ✓ Carla
  … Davi  … Edu
[ Revelar agora ]   ← só anfitrião, só se faltar alguém
```

- "Revelar agora" abre `confirm()` (mesmo padrão do `GameHeader`) dizendo quem vai pagar: "Revelar agora?
  Davi e Edu perdem 1 vida."
- Depois de enviar, o campo vira o chute travado ("Você chutou 116 anos").
- Eliminado vê a mesma tela sem o campo ("Você tá fora. Assiste aí.").

Revelação: a **régua** (`Regua.svelte`) mostra a faixa do menor ao maior valor entre os chutes **e a
resposta** (a resposta pode ficar fora dos chutes), com um marcador por chute e um destaque para a resposta.
Chutes iguais viram um marcador com os nomes juntos. Embaixo, a lista da rodada ordenada da mais perto para
a mais longe, com a distância ("Edu errou por 16 anos") e quem perdeu vida em destaque (Card laranja se
saiu, amarelo se só perdeu vida, como no Se passou). Botão "Próxima pergunta" só no anfitrião.

- A régua segue o tema: faixa com borda preta, marcadores com `--ink`, resposta em cor de acerto (`--teal`).
  Sem gradiente. Com até 12 nomes, os rótulos não podem se sobrepor (empilhar ou alternar acima/abaixo é
  call do builder, desde que legível num celular em retrato).
- Cabeçalho: `GameHeader` com `confirmLeave` durante a partida; sair pelo "←" na partida = sair da sala
  (desistência).
- Erros de conexão e de entrada com copy curta no tom do site: "Essa sala não existe. Confira o código.",
  "Sala cheia: no máximo 12 pessoas.", "Já tem alguém com esse nome na sala.", "O site atualizou.
  Recarregue a página.", "Sem conexão. Tentando de novo…".

### 8. Registro (`src/lib/games/index.ts`)

```ts
{
	id: 'chutometro',
	name: 'Chutômetro',
	description: 'Todo mundo chuta um número. Quem ficar mais longe perde vida.',
	emoji: '🎯',
	color: 'pink',
	minPlayers: 2,
	maxPlayers: 12,
	route: 'chutometro/'
}
```

Cor `pink`: na grade 3×2 o Chutômetro fica abaixo do Se passou (`blue`) e ao lado do Paleta (`teal`); o
Quiz (`pink`) fica longe. O card ocupa um dos "Em breve".

### 9. Deploy

- `deploy.yml` ganha um job do servidor antes do build do site: instala, roda os testes e o check do
  servidor, e publica com `cloudflare/wrangler-action` usando `CLOUDFLARE_API_TOKEN` e
  `CLOUDFLARE_ACCOUNT_ID`. O build do site passa a depender desse job: se o servidor não subir, o site novo
  não sobe (evita site com protocolo que o servidor não entende).
- O build do site recebe o endereço do servidor (`rodada-salas.lucascbernardoni.workers.dev`).
- O primeiro deploy cria o Worker e o subdomínio da URL; pode levar um minuto para responder.
- Token conferido pelo usuário: template "Edit Cloudflare Workers" (inclui Workers Scripts Write na conta).
- Dev local: `wrangler dev` (servidor) junto com `npm run dev` (site). Para testar com celulares de
  verdade na rede de casa, os dois escutam em `0.0.0.0` e o site aponta para o IP da máquina.

### 10. CLAUDE.md

Atualizar: stack (servidor), comandos novos, estrutura (`server/`, `src/lib/sala/`, `chutometro/`),
"Como adicionar um jogo de sala" (módulo + registro em `modules.ts` + página com `SalaClient`), e a regra de
que código em `src/lib/sala/` e regras de jogo usadas pelo servidor não importam Svelte, `$app` nem JSON.

## Calls minhas (não decididas pelo usuário)

- Worker `rodada-salas`; Durable Object `Sala`; código de 4 letras; link com hash.
- Snapshot filtrado por pessoa a cada mudança (em vez de eventos).
- Começar/Jogar de novo com todos os membros, conectados ou não.
- Quem chega com partida em andamento espera a próxima (o usuário deixou atrasados de lado; isso é o mínimo
  para não travar nem perder a pessoa).
- Lugar desconectado pode ser assumido pelo mesmo nome, com confirmação de quem entra.
- Tela acesa o tempo todo na sala.
- Vaga de `settings` na sala e no contrato, vazia no Chutômetro.
- Encerrar a partida não revela a rodada em andamento; vivos ordenados por vidas no placar.
- "Sair da sala" durante a partida = eliminado na hora.
- Chute enviado não muda.
- "Pular pergunta" do anfitrião, como no Se passou.
- Histórico compartilhado com o Se passou pelo celular do anfitrião, mais o histórico da própria sala.
- Sala apagada depois de 12 h sem atividade.
- Vírgula decimal e ponto de milhar no chute, com prévia.
- Cor `pink` e emoji 🎯 no registro; descrição do card.

## Calls do builder

- Nomes exatos de arquivos, tipos, funções, mensagens do protocolo e scripts do `package.json`.
- Como o `server/` resolve `#lib/...` (subpath imports ou `alias` do wrangler).
- `compatibility_date` do Worker e flags.
- Layout exato da régua com muitos nomes, dentro das regras acima.
- Copy final das telas, no tom do `CLAUDE.md`.
- Como guardar o estado no storage do Durable Object (uma chave JSON basta).

## Ordem de entrega

1. Antes do merge, um deploy de teste do Worker `rodada-salas` a partir da branch, para conferir o token
   (autorizado pelo usuário). O jeito (ex.: `workflow_dispatch` na branch publicando só o servidor, sem
   publicar o site) é call do builder; não pode publicar o site a partir da branch.
2. Merge na `main`: o CI publica servidor e depois o site.

## Verificação

- `npm run check`, `npm run build` e o check do servidor passam; existe `build/chutometro/index.html`.
- Testes puros: regras de quem perde (exemplo do usuário, empate parcial, empate geral, 1x1, ninguém enviou,
  desistência, tirar da sala, encerrar), parse do chute (vírgula/ponto), sala (entrar, nome repetido, sala cheia, começar com
  todos, assumir lugar desconectado pelo nome, jogar de novo, `waiting`), e que a `view` em `guessing` nunca contém chute
  alheio nem a resposta.
- Manual, com `wrangler dev` e várias abas/celulares: partida completa até o placar; reload no meio volta no
  lugar; bloquear a tela do anfitrião mostra "Esperando a Ana voltar" e volta ao normal quando ele reconecta; "Revelar agora" com gente faltando;
  jogar de novo na mesma sala; versão diferente avisa.
- Depois do merge: deploy do CI publica o Worker e o site; partida real com 2+ celulares.
