# Paleta na sala (cada um no seu celular)

Data: 2026-12-18

## Intenção

O Paleta hoje tem dois jeitos de jogar: **sozinho** e **partida com código** (abordagem B: o código de 6 letras é
a semente, cada celular sorteia as mesmas cores e no fim o grupo compara as telas). O usuário sempre quis um
**placar único** juntando todo mundo, e reclamou de ter de criar um código novo a cada partida. Também tinha
adiado a escolha dos tempos pelo anfitrião "para quando tiver servidor". Agora o site tem servidor de salas
(Cloudflare Durable Objects, `2026-12-18-salas-chutometro-design.md`), e o Impostor e o Chutômetro já jogam
nele (`2026-12-18-impostor-sala-design.md`).

Este trabalho leva o Paleta para a sala: cada um no próprio celular, mesmas cores para todos, resultado de
cada rodada com **as cores de todo mundo lado a lado**, placar final juntando o grupo, mesma sala para jogar de
novo e tempos escolhidos pelo anfitrião. O modo sozinho continua igual.

É o primeiro jogo de sala **com tempo**. O servidor só acorda quando chega mensagem (hibernação; nada de
`setTimeout`), então o desenho do relógio é a parte central deste documento.

## Regras (decididas pelo usuário)

1. **A sala substitui a partida com código.** O início do Paleta vira: Criar sala / Entrar com código / Jogar
   sozinho. O código-semente sai do projeto (proposta minha, sem objeção).
2. **Jogar sozinho não muda**: regras, tempos (contagem 4s, memorização 5s, ajuste sem tempo, "Próxima" manual)
   e telas.
3. **O anfitrião escolhe, na espera da sala**: modo, rodadas (3 até o máximo do modo, como hoje),
   **tempo de memorizar** (só no Clássico, de 1 a 10s, padrão 5s) e **tempo de pintar** (todos os modos, de
   3 a 30s, padrão 10s). Contagem (4s) e resultado (**8s**, eram 5s) são fixos.
4. **Rodada**: contagem → memorização (só no Clássico) → pintar → resultado → próxima, andando sozinha, sem
   toque entre rodadas.
5. **Quando todo mundo trava, o resultado aparece na hora.** O tempo de pintar vira o limite. Travar continua
   definitivo. Se o tempo acaba sem travar, vale o que estiver nas barras.
6. **Enquanto pinta**, embaixo do "Travar", quem ainda falta ("Faltam Beto e Lia"), e a lista encolhe conforme
   as pessoas travam.
7. **Resultado da rodada, sem nota numérica**: em cima, "Era essa" ao lado de "Você fez", com a sua posição no
   canto do seu palpite e na legenda ("Você fez · 5º de 12"). Embaixo, o **mural**: grade de 3 colunas com um
   quadrado por pessoa (cor ou figura pintada, posição no canto, nome embaixo), da mais perto à mais longe,
   você incluído e marcado (borda grossa + sombra, "(você)" no nome). O 1º lugar fica em amarelo (no mural e
   no seu par, se for você). Nos modos de figura, o nome do time/marca vai em cima, como hoje, e cada
   quadrado mostra a figura pintada pela pessoa. Mockup aprovado:
   `.superpowers/brainstorm/114164-1797619115/content/resultado-rodada-v2.html` (fora do git).
8. **Placar final pela soma das notas.** A nota (0–1000, ΔE2000, curva atual) é calculada a cada rodada mas
   **fica escondida** durante a partida; no fim aparece só o total de cada um ("3.412 de 5.000"), do maior para
   o menor, empate dividindo a posição (1º, 1º, 3º).
9. **Fim de partida** (proposta minha, aceita): ranking com os totais (o seu destacado, o 1º em amarelo);
   embaixo, "Suas rodadas", as linhas do resumo de hoje (cor certa e a sua lado a lado) mostrando a
   **posição** em vez da nota; tocar numa rodada abre o mural daquela rodada.
10. **Sala** (proposta minha, aceita): 2 a 12 pessoas; o anfitrião tem "Jogar de novo" (mesma sala) e "Encerrar
    partida", da sala genérica; quem entra no meio joga a partir da próxima partida.
11. **Quem cai ou não trava** (proposta minha, aceita): vale o palpite que chegou ao servidor; se nada chegou, a
    posição inicial das barras.
12. **Espera** (proposta minha, aceita): o anfitrião vê os controles de modo, rodadas e tempos; os outros veem
    o resumo ("Clássico · 5 rodadas · pintar 10s") e a prévia do modo.

## Objetivos

1. Módulo de sala do Paleta (`GameModule`) com testes `node --test`.
2. Relógio da sala: horários em hora do servidor, celulares acertados por ela, rodada fechada pelos avisos dos
   celulares (abordagem escolhida, abaixo).
3. Página `paleta/` com dois modos: sala (novo) e sozinho (o de hoje, intacto para quem joga).
4. Código-semente removido (`code.ts`, partida com código no `PaletaGame`, telas de criar/entrar com código).
5. Servidor conhecendo o Paleta.
6. `CLAUDE.md` atualizado (estrutura, Paleta, e o padrão de jogo de sala com tempo).

## Não objetivos

- Mudar o modo sozinho (regras, tempos, telas, copy), a nota (fórmula e curva), os modos, as figuras ou a
  prévia da home.
- Despertador no servidor (alarme do Durable Object para fases). Fica para quando outro jogo precisar.
- Mostrar a nota de cada rodada em qualquer tela da sala.
- Histórico entre partidas ou placar acumulado entre partidas da mesma sala (cada partida é independente).
- Teste de ponta a ponta (`server:smoke`) do Paleta: o smoke continua jogando o Chutômetro. O módulo tem testes
  próprios; partida real com 2+ celulares é teste manual.
- Compatibilidade com links antigos `paleta/#KNQUSW` (código de 6 letras): o hash não é um código de sala
  válido e é ignorado, e a página abre no início.
- Pausar a partida.

## Anti-objetivos (seria falha mesmo funcionando)

- **A cor certa visível na tela durante o pintar**, ou em qualquer tela entre a memorização e o resultado.
- **Palpite de outra pessoa na rede antes do resultado** daquela rodada (a visão do servidor filtra; "esconder
  na tela" não basta). Nos **modos de figura**, a cor-alvo também não vai na rede antes do resultado (o jogo é
  pintar de cabeça). No Clássico a cor-alvo da rodada vai na visão desde a contagem, porque é o celular que
  decide quando mostrar a memorização; ver "Visão".
- **Nota de rodada na tela** ou na visão. Só posição. Total só no fim.
- **Rodada presa para sempre** porque alguém caiu, apagou a tela ou saiu.
- **Palpite de uma rodada contando em outra** (ação atrasada): toda ação leva o número da rodada.
- **Vantagem de ponto de partida**: as barras começam na mesma posição para todos na rodada.
- **Celulares descolados do grupo** (um vendo a cor quando os outros ainda estão na contagem) por relógio do
  aparelho errado: as fases seguem a hora do servidor, não a do celular.
- **Mudança de comportamento no Chutômetro ou no Impostor.** O contrato `GameModule` e `room.ts` não mudam;
  o que muda na sala genérica é só aditivo (hora do servidor no snapshot, relógio acertado no `SalaClient`).
- **Código-semente morto ou comentado** no projeto, ou telas de sala duplicadas.
- **Modo sozinho alterado** para quem joga.

## Restrições

- Todas as regras do `CLAUDE.md`: runes, `#lib/...` com extensão, `resolve`, tokens, `--tap-size`, `.stage` +
  `{#key}` + `screenIn`/`screenOut` (+ `settleTaps` onde a tela seguinte tem botão no mesmo lugar), copy no
  imperativo de "você", exceção de gradiente só nas faixas das barras.
- O que o servidor importa (`module.ts` do Paleta e tudo que ele importa) não importa Svelte, `$app`,
  `#lib/components` nem JSON. Hoje `modes.ts` importa `escudos.json` e `marcas.json`, e `types.ts` importa o
  tipo `Snippet` do Svelte: o módulo não pode puxar esses arquivos como estão (ver "Onde fica cada coisa").
  Só `server/modules.ts` importa os JSONs das figuras.
- Estado da partida em JSON puro (sem `undefined`, `Map`, `Date`): é salvo no storage da sala.
- Funções do módulo nunca lançam erro por entrada da rede: ação inválida devolve `{ ok: false }`.
- `leave(state, id)` e `finish(state)` não recebem `ctx` (sem `now`) no contrato atual, e ele não muda.
- Adicionar `'paleta'` em `ROOM_GAME_IDS` e o campo `now` no `RoomSnapshot` são mudanças compatíveis: **não**
  sobem `PROTOCOL_VERSION`. O CI publica o servidor antes do site. Cliente novo com servidor velho (sem `now`):
  relógio sem acerto (diferença 0).
- `MAX_MEMBERS` = 12 = `maxPlayers` do módulo.

## Abordagens

### Quem controla o relógio (escolhida pelo usuário: A)

Em todas: o servidor guarda os horários das fases na hora dele e manda a hora dele junto com o estado; cada
celular acerta o relógio por ela.

1. **A. Os celulares avisam, o servidor confere (escolhida).** Quando o tempo de pintar acaba, cada celular
   manda o palpite sozinho. O servidor fecha a rodada quando todos travaram, ou no primeiro aviso depois do
   prazo (com folga), preenchendo quem faltou com a posição inicial das barras. As fases seguintes saem do
   horário em que a rodada fechou, calculadas no celular. A sala genérica não muda (só passa a mandar a hora).
   Custo: com todos os celulares de tela apagada a revelação espera alguém voltar, o que não faz diferença
   para quem joga.
2. **B. Despertador do servidor.** O módulo pede "me acorde às T" e a sala usa o alarme do Durable Object.
   Mais sólido e reaproveitável, mas mexe no contrato de todo jogo de sala e no alarme que hoje faz a limpeza;
   risco para Chutômetro e Impostor, que estão no ar. Fica para quando outro jogo precisar de tempo.
3. **C. O celular do anfitrião manda.** Descartada: tela dele apagada trava a partida de todos.

### Sozinho + sala na mesma página (segue o Impostor)

Um componente por modo (`PaletaSala`, `PaletaSolo`), a página escolhe qual montar, o núcleo puro e as peças de
tela ficam compartilhados. Mesma decisão do Impostor ("nada de código comentado para desligar um modo").

### Código-semente (proposta minha, sem objeção)

A sala faz tudo o que a partida com código fazia, sem as limitações (código novo a cada partida, tempos fixos
dentro de 6 letras, placar comparando telas). Manter os dois seria três jeitos de jogar em grupo no mesmo jogo.
Sai.

## Design

### 1. Onde fica cada coisa

```
src/lib/games/paleta/
  module.ts            # NOVO: createPaletaModule(figuras): GameModule do modo sala
  timeline.ts          # muda: sai phaseAt/adjustsFinished (partida com código); entra o calendário da
                       #   rodada da sala (função pura, usada pelo módulo e pelo site)
  modes.ts             # muda: sem import de JSON; fábrica dos modos recebendo as listas de figuras
  <catálogo do site>   # NOVO ou dentro de figuras.ts: importa os JSONs e monta MODES para o site
  types.ts             # muda: sai MatchKind/MatchCode/DecodeResult/CodeError; entram os tipos da sala;
                       #   SwatchProps (que importa Snippet) sai para um arquivo que o módulo não importa
  game.svelte.ts       # muda: PaletaGame só do modo sozinho
  code.ts              # SAI
  PaletaSolo.svelte    # NOVO: o modo sozinho (o que hoje está na página, sem a partida com código)
  PaletaSala.svelte    # NOVO: o modo sala
  <peças comuns>       # NOVO: escolha de modo e rodadas, as três barras, par "Era essa / Você fez",
                       #   linhas do resumo, contagem, barra de tempo… (nomes e divisão: builder)
  Mural.svelte         # NOVO: grade do resultado (usada no resultado e no detalhe de uma rodada no fim)
src/routes/paleta/+page.svelte   # escolhe o modo e monta um dos dois
src/lib/sala/protocol.ts         # 'paleta' em ROOM_GAME_IDS; now no RoomSnapshot
src/lib/sala/room.ts             # roomSnapshot recebe e põe o now
src/lib/sala/client.svelte.ts    # acerto do relógio (serverNow())
server/sala.ts                   # passa Date.now() ao roomSnapshot
server/modules.ts                # paleta: createPaletaModule(<listas dos JSONs>)
tests/paleta/module.test.ts      # NOVO, incluído em sala:test
tests/paleta/timeline.test.ts    # NOVO (ou dentro de module.test.ts): calendário da rodada
src/lib/games/index.ts           # Paleta: maxPlayers 12 (era Infinity)
CLAUDE.md
```

`seeded.ts` fica (os testes de `modes` e `demo` usam); o comentário que fala de `CODE_VERSION` muda.

### 2. Calendário da rodada (`timeline.ts`, puro)

Constantes da sala: `COUNT_MS = 4000`, `RESULT_MS = 8000`, `CLOSE_GRACE_MS = 1500` (folga para os palpites
automáticos em trânsito). Faixas dos ajustes: memorizar 1000–10000 em passos de 1000; pintar 3000–30000 em
passos de 1000.

Para uma rodada que começa em `startsAt` (hora do servidor):

- contagem `[startsAt, +COUNT_MS)`;
- memorização `[…, +showMs)` (só Clássico; nos modos de figura `showMs = 0` e a fase não existe);
- pintar `[…, +adjustMs)`; o fim é o **prazo** da rodada;
- depois do prazo, até a rodada fechar: **"revelando"** (tela de espera curta);
- resultado `[closedAt, closedAt + RESULT_MS)`;
- a rodada seguinte começa em `closedAt + RESULT_MS`.

A primeira rodada começa no `ctx.now` do `start`. Uma função pura devolve, a partir da visão e da hora do
servidor, a fase atual (`count | show | adjust | revealing | result | summary`), a rodada e o tempo restante;
a página a chama a cada quadro com `client.serverNow()`.

### 3. Módulo (`createPaletaModule`)

Recebe as listas das figuras (escudos e marcas: `id`, `name`, `target`) e monta os modos com a mesma lógica de
sorteio de `modes.ts` (o sorteio usa `ctx.rng`; não precisa mais ser reproduzível por semente).
`minPlayers: 2`, `maxPlayers: 12`. `parseCarry: () => null`, `carry` vazio: cada partida é independente.

**Settings** `{ mode, rounds, showMs, adjustMs }`. `defaultSettings`: Clássico, 5 rodadas, 5000, 10000.
`parseSettings` aceita só modo existente, rodadas inteiras de 3 até o `maxRounds` do modo e tempos inteiros
dentro das faixas em passos de 1000; qualquer outra coisa devolve `null`.

**Estado** (forma exata com o builder), com pelo menos:

- modo, total de rodadas, `showMs` e `adjustMs` efetivos (figura: `showMs = 0`);
- o plano sorteado: por rodada, cor-alvo, `item`/`label` da figura e posição inicial das barras (a mesma para
  todos);
- jogadores `{ id, name, left }` na ordem de entrada (só quem estava na sala no `start`, sem os `waiting`);
- `startedAt`; por rodada fechada, `closedAt`, o palpite de cada um (RGB, como a nota compara) e a nota;
- da rodada aberta: quem já travou e o palpite de cada um;
- `finished` (anfitrião encerrou).

**Ações** (todas com `round`, o índice da rodada aberta; outro número → `{ ok: false }`):

- `{ type: 'lock', round, guess: { h, s, v } }`: guarda o palpite de quem manda. Recusa se: não é jogador, saiu,
  já travou nessa rodada, a rodada já fechou, `h`/`s`/`v` fora de `[0, 360)`/`[0, 1]` ou não finitos, ou a
  fase de pintar ainda não começou (com tolerância de 1s para relógio). Aceita **depois do prazo** enquanto a
  rodada não fechou (palpite automático em trânsito). Se, com esse palpite, todos os jogadores que não saíram
  travaram, **fecha a rodada** com `closedAt = ctx.now`.
- `{ type: 'close', round }`: fecha a rodada se todos os que não saíram travaram **ou** se
  `ctx.now ≥ prazo + CLOSE_GRACE_MS`; senão `{ ok: false }`. Quem não travou fica com a posição inicial das
  barras. Idempotente na prática: a segunda chamada já encontra outra rodada aberta e é recusada.

**Fechar a rodada**: palpites que faltam = posição inicial; nota de cada um (`scoreColors`); `closedAt`.
Entram só os jogadores que não saíram. Posições da rodada por nota, empate dividindo a posição (como
`rankEntries`).

**`leave`**: marca `left`. Não fecha a rodada (não tem `now`); os celulares veem na visão que todos os que
restam travaram e mandam `close`, que é aceito por essa regra. Se ninguém resta, a partida acaba (`isOver`)
(call minha).

Quem está **desconectado mas não saiu** continua contando como "falta": segura a revelação antecipada até o
prazo (call minha; o módulo não sabe quem está conectado, e quem caiu por segundos pode voltar e travar).

**`finish`**: marca `finished`. A rodada aberta é descartada (não conta). **`isOver`**: `finished` ou todas as
rodadas fechadas. A sala vai para `ended` no fechamento da última rodada; o celular ainda mostra o resultado
dela por `RESULT_MS` antes do placar (o horário está na visão).

**Visão** (forma exata com o builder):

- configuração da partida (modo, rodadas, tempos), `startedAt`, jogadores (`id`, `name`, `left`), `me` (id ou
  `null` para quem só olha);
- **rodada aberta**: índice, `startsAt`, `item`/`label`, posição inicial das barras, ids de quem já travou e se
  eu travei. Cor-alvo **só no Clássico** (o celular precisa dela na memorização, que ele mesmo agenda); nos
  modos de figura, `null`. Nenhum palpite, nem o meu;
- **rodadas fechadas**: índice, `closedAt`, cor-alvo, `item`/`label`, e por jogador o palpite (RGB) e a
  **posição**. Nunca a nota;
- **totais** (nota somada por jogador que não saiu) **só quando `isOver`**, mais o máximo (`rodadas fechadas ×
  1000`).

### 4. Hora do servidor (sala genérica, aditivo)

- `RoomSnapshot.now`: `Date.now()` do servidor no envio (`roomSnapshot` recebe o `now`; o Durable Object passa).
- `SalaClient`: a cada snapshot, amostra `snapshot.now − Date.now()`. A amostra subestima a diferença pelo
  atraso da rede, então vale a **maior amostra recente** (ex.: dos últimos 30s ou 10 snapshots; janela com o
  builder). `serverNow()` = `Date.now()` + diferença. Sem `now` no snapshot (servidor velho), diferença 0.
- Chutômetro e Impostor não usam e não mudam.

### 5. O celular na partida (`PaletaSala`)

- **Relógio**: `requestAnimationFrame` durante a partida, como hoje, com a fase da função pura do §2.
- **Contagem, memorização**: iguais às de hoje ("Prepare-se, 3, 2, 1"; "Decore essa cor").
- **Pintar**: igual a hoje (barra de tempo, nome da figura, prévia, três barras, "Travar"), com as barras
  partindo da posição inicial da rodada. Embaixo do botão, "Faltam Beto e Lia" (jogadores que não saíram e não
  travaram, eu incluído só se ainda não travei; texto com `joinNames`). Travou: barras e botão desabilitados,
  "Travada. Espere o resto." (copy final com o builder).
- **Palpite automático**: no prazo (hora do servidor), se não travou, manda `lock` com o que está nas barras.
- **Revelando**: depois do prazo, até a rodada fechar: tela curta de espera. Se a rodada não fechou em
  `prazo + CLOSE_GRACE_MS` (+ uma margem pequena), manda `close`, e repete a cada ~2s enquanto não fechar e
  houver conexão. Também manda `close` quando a visão mostra que todos os que restam travaram e a rodada segue
  aberta (alguém saiu).
- **Resultado**: o mockup aprovado (regra 7), com a barra de tempo "Próxima em…" (ou "Placar em…" na última).
- **Placar** (sala em `ended`, depois do resultado da última): regra 9. `FinalScoreboard` com os totais
  formatados em pt-BR ("3.412") e o máximo; "Suas rodadas" com as linhas (cor certa e a minha, posição); tocar
  abre um `<dialog>` com o par e o mural daquela rodada (o padrão de `<dialog>` do resumo de hoje). Quem só
  olhava vê o ranking sem "Suas rodadas".
- **Anfitrião no fim**: "Jogar de novo" (mesmos ajustes) e um jeito de trocar modo, rodadas ou tempos antes de
  começar de novo (a sala aceita `settings` fora do `playing`). Os outros: "Esperando <anfitrião>…".
- **Cabeçalho**: chip "3/5" na partida, "Reconectando…" sem conexão (como o Chutômetro); `confirmLeave` na
  partida.
- **Pré-carga** das figuras do plano assim que a partida começa (`preloadFiguras`, como hoje).

### 6. Espera da sala

`SalaEntrada` com o card de abertura do Paleta e o botão extra "Jogar sozinho" (troca para o modo sozinho).
Na `SalaEspera`, pelo snippet `actions`: o anfitrião vê os cards de modo com a prévia (`ModeDemo`), o slider de
rodadas e os sliders de memorizar (só Clássico) e pintar, todos com o `ColorSlider` e a faixa da Matiz, e
"Começar" (desabilitado com menos de 2). Cada mudança vai para a sala como `settings` (sem inundar a rede
enquanto arrasta; forma com o builder). Os outros veem o resumo dos ajustes e a prévia do modo, e "Esperando
<anfitrião> começar.". Quem entra durante a partida vê `SalaAguardando` ("Partida em andamento. Você entra na
próxima.").

### 7. Modo sozinho (`PaletaSolo`)

O fluxo de hoje sem a partida com código: início próprio some (a entrada é a da sala), "Jogar sozinho" abre a
escolha de modo e rodadas, partida, resumo. "Voltar" na escolha volta para o início da sala; "Jogar de novo" no resumo volta para a escolha de modo e
rodadas, já que o início de três botões deixa de existir (call minha). `PaletaGame` perde
`kind`, código, `begin`, `joinMatch`, `#syncCode` e o que só servia à partida com código.

### 8. Testes (`node --test`, em `sala:test`)

Módulo: `parseSettings` (faixas, passos, modo inexistente, rodadas acima do máximo do modo); `start` (plano,
posições iniciais iguais para todos, `waiting` fora); `lock` (rodada errada, duas vezes, quem saiu, quem não
joga, HSV inválido, antes do pintar, depois do prazo com a rodada aberta); todos travaram → fecha em `now`;
`close` antes do prazo + folga → recusado, depois → fecha preenchendo com a posição inicial; `leave` + `close`;
posições com empate; `finish` no meio da rodada; `isOver` no fechamento da última; calendário (rodada seguinte
começa em `closedAt + RESULT_MS`); visão sem palpites alheios nem notas, sem cor-alvo de figura antes do
fechamento, totais só no fim. Calendário: fases nas bordas, com e sem memorização.

### 9. `CLAUDE.md`

Estrutura do Paleta (arquivos novos, `code.ts` fora, página com dois modos), `seeded.ts`, `maxPlayers`, e um
parágrafo em "Como adicionar um jogo de sala" sobre jogo com tempo: horários na hora do servidor, celulares
acertados por `serverNow()`, ações com marca de rodada, rodada fechada por aviso dos celulares com folga.

## O que fica com o builder

- Forma exata de estado, ações e visão; nomes e divisão dos componentes compartilhados entre sozinho e sala
  (requisito: nenhuma tela duplicada).
- Onde montar `MODES` do site sem JSON no que o servidor importa, e onde vai o `SwatchProps`.
- Janela da maior amostra no acerto do relógio; cadência do `close` repetido; como limitar os `settings`
  enquanto o anfitrião arrasta.
- Copy das telas novas (espera, "Faltam…", travado, revelando, fim), no tom do `CLAUDE.md`.
- Layout fino do mural (altura dos quadrados por número de pessoas, quadrados maiores com até 6).
