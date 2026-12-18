# Home: vitrine com prévia dos jogos

Design completo. Direção aprovada pelo usuário em 2026-12-18 na conversa com mockups; este documento
aguarda aprovação. Mockup aprovado: [`2026-12-18-home-vitrine-mockup.html`](2026-12-18-home-vitrine-mockup.html)
(abrir direto no navegador a partir do repo; os botões "Computador / Celular" trocam a largura e o botão
"Sanfona" é o layout escolhido para o celular. "Lista" e "Compacto" foram alternativas descartadas).

## Intenção

O usuário gosta do neobrutalismo do site, mas sente que falta identidade e vida, principalmente **logo de
cara**: fundo liso, cards simples demais, hover sem graça. A referência foi o dialed.gg (identidade feita de
movimento e coreografia, não de cor). O que mais passou sensação de "profissional" no próprio projeto foi a
prévia animada que aparece no card do modo escolhido no Paleta (`ModeDemo`).

A resposta: levar essa prévia para a home. Cada jogo mostra uma cena curta dele mesmo, num card com mais
movimento, sobre um fundo com textura. Sucesso é abrir a home e sentir que o site está vivo e tem cara
própria, sem perder o neobrutalismo.

## Metas

- Cabeçalho novo: logo menor à esquerda, título, uma linha de descrição e etiquetas.
- Cada jogo ganha uma prévia animada própria, visível na home.
- Computador: grade "Vitrine" (3 colunas) com a prévia rodando no hover.
- Celular: "Sanfona": um jogo por linha, só um aberto por vez com prévia, descrição e "Jogar".
- Fundo pontilhado no site todo.
- Movimento com mola (hover, entrada em cascata, abrir e fechar da sanfona).
- Todo jogo novo passa a trazer sua prévia (cobrado pelo `npm run check`).

## Não-metas

- Telas de dentro dos jogos: só ganham o fundo pontilhado. Nada mais muda nelas.
- `Button`, `Card` e demais componentes compartilhados continuam como estão.
- Som, vibração, brilho, desfoque (coisas do dialed que o tema proíbe ou que ficam para depois).
- Abrir na sanfona o último jogo jogado (ideia que ficou para depois).

## Anti-metas (falharia mesmo funcionando)

- Prévia ilegível ou com texto estourando a telinha (foi o motivo de descartar a grade de 2 colunas no
  celular).
- Home no celular que exige rolar muito para achar um jogo (motivo de descartar a "Lista" de linhas grandes).
- Quebrar as regras do tema: gradiente (fora a faixa de matiz, que já é exceção), blur, texto branco,
  animação fora de `prefers-reduced-motion: no-preference`.
- Layout que pula no carregamento (a página é pré-renderizada; nada de decidir o layout em JS).

## Restrições

- Tudo do CLAUDE.md: Svelte 5 só com runes, tokens de `src/app.css`, `resolve` para links, `#lib/...` com
  extensão, alvos de toque ≥ `--tap-size`, movimento de 150–250ms nas transições, foco visível.
- A home é pré-renderizada (`prerender = true`). O layout de cada largura sai do CSS, não de JS.
- `src/lib/games/index.ts` é importado por todas as páginas de jogo (`getGame`): não deve passar a importar
  as prévias.
- Testes de funções puras rodam com `node --test` fora de `src/` (o `svelte-check` não tem os tipos do Node).

## Abordagens

1. **Cena montada à mão para cada jogo (escolhida).** Cada pasta de jogo ganha um `Preview.svelte` com uma
   mini cena roteirizada, como no mockup. Um relógio compartilhado toca, pausa e respeita movimento reduzido.
   O roteiro é uma função pura testada no Node. Nítido em tamanho pequeno, leve, controle total do que
   aparece. Custo: cada jogo novo escreve sua cena, e a cena pode ficar defasada se o jogo mudar de cara.
2. **Tela real do jogo encolhida, com um "robô" jogando.** Sempre fiel, mas as telas são de tela cheia (texto
   ilegível encolhido), a home carregaria o código de todos os jogos (incluindo SVGs do Paleta) e ficaria
   acoplada a cada um. Descartada.
3. **Vídeo/GIF gravado.** Pesado, borrado, foge do visual nítido e exige regravar a cada mudança. Descartada.

O usuário escolheu a 1.

## Decidido com o usuário

- Computador: layout **Vitrine** (grade de 3 colunas com prévia), com o **cabeçalho da Lista** (logo menor à
  esquerda, título, descrição, etiquetas).
- Título: **"Mini games pra jogar com a galera."** Sem "um celular só" / "passando de mão em mão": outra
  sessão está fazendo o modo com servidor (cada um no seu celular).
- Celular: **Sanfona**. Todos os jogos em linhas fechadas (emoji, nome, etiqueta de pessoas, seta); um aberto
  mostra prévia, descrição e "Jogar". Tocar em outro abre ele e fecha o anterior. **Tocar no aberto fecha;
  pode ficar tudo fechado.**
- Abrir e fechar a sanfona com **transição sutil**.
- As cores "Alvo" e "Você" da prévia do Paleta são grandes (cada uma ocupa metade da largura da telinha).
- Escopo: home. Fundo pontilhado vale para o site todo.
- Abordagem 1 (cena por jogo), com as escolhas listadas na conversa (abaixo, em "Arquitetura").

## Design

### Cabeçalho

- Computador: logo à esquerda (~15rem de largura), à direita o título em `--text-2xl`/maior, a descrição e as
  etiquetas (`Chip`).
- Celular: logo pequena (~7rem) ao lado do título; descrição e etiquetas ocupam a largura toda embaixo.
- Texto, exatamente:
  - Título: "Mini games pra jogar com a galera."
  - Descrição: "Jogos rápidos pra animar o rolê: perguntas, chutes, blefe e cores. Escolha um e bora."
  - Etiquetas: "{n} jogos" (n = `games.length`; "1 jogo" no singular) e "Sem instalar nada".
- O título "Escolha o jogo" da seção de jogos continua visível no computador e fica só para leitor de tela no
  celular (`.visually-hidden`, não `display: none`: ele rotula a seção).

### Computador: Vitrine (largura ≥ 40rem, o breakpoint que a home já usa)

- Grade de 3 colunas, linhas da mesma altura, vagas "Em breve" completando 6 (como hoje).
- Card de jogo, de cima para baixo: emoji num quadrado branco + etiqueta de pessoas; **telinha da prévia**
  (fundo `--white`, `--border-thin`, ~9rem de altura); nome; descrição; "Jogar →" com cara de botão branco.
- O card inteiro é o link do jogo (como hoje).
- Parado, a telinha mostra o **quadro final** da cena (o resultado: alternativa certa marcada, "Passou!",
  palavra diferente destacada, nota do Paleta). No hover ou foco, a cena roda em loop desde o começo; ao sair,
  volta ao quadro final.
- Hover (dentro de `@media (hover: hover)`, translações também dentro de `prefers-reduced-motion:
  no-preference`): card sobe com mola e a sombra cresce; o emoji gira um pouco e cresce; a seta do "Jogar"
  anda alguns pixels. Toque/clique afunda o card (padrão atual).

### Celular: Sanfona (largura < 40rem)

- Um jogo por linha, todas da largura da coluna.
- Linha fechada: emoji (~2.5rem), nome, etiqueta de pessoas e uma seta (chevron) à direita. A linha toda é o
  alvo de toque de abrir/fechar.
- Aberto: telinha da prévia (~8.75rem de altura), descrição e botão "Jogar →" (`Button` com `href`,
  `variant="white"`, `block`, por estar sobre card colorido). A seta gira.
- O primeiro jogo da lista começa aberto. Só um aberto por vez. Tocar no aberto fecha (todos fechados é um
  estado válido). Tocar dentro da prévia ou da descrição não fecha.
- Abrir/fechar: transição sutil de altura com fade do conteúdo, 150–250ms, curva suave. Com movimento
  reduzido, instantâneo.
- As vagas "Em breve" viram uma linha tracejada só (se houver vaga).
- A prévia do jogo aberto roda sozinha enquanto estiver na tela; as dos fechados não rodam.

### Prévias (conteúdo fixo, escolhido a dedo)

Conteúdo fixo, não sorteado do `data.json`, para o texto nunca estourar a telinha. Medidas em `em` para a
cena escalar com a telinha. Cada cena tem um quadro final parado. Durações aproximadas (o mockup é a
referência de ritmo):

- **Quiz** (~4.8s): pergunta "Qual é a capital da Austrália?" (existe no `data.json`), alternativas Sydney,
  Canberra, Melbourne com cara de botão pequeno. Sydney é "tocada" (afunda), fica `--orange` com ✗ e treme;
  Canberra fica `--teal` com ✓. Fade e recomeça. Quadro final: Sydney laranja, Canberra verde.
- **Se passou** (~5.4s): "Quantos países tem a África?" (versão curta da pergunta do `data.json`, resposta
  54). Barras crescendo com mola, uma por chute: Ana 20, Bia 35, Caio 48, Duda 60, com valor e nome embaixo.
  Aparece a linha tracejada da resposta (54); a barra de 60 fica `--orange`, treme e ganha o selo "Passou!".
  Quadro final: tudo visível com o selo.
- **Impostor** (~5.6s): legenda "Todo mundo tem a mesma palavra…". Quatro cartinhas viram uma a uma: Praia,
  Praia, Piscina, Praia (par do `data.json`; o impostor recebe outra palavra e não sabe). A carta "Piscina"
  cresce, fica `--pink` e treme; a legenda vira "…menos um.". As cartas desviram e recomeça. Quadro final:
  cartas abertas com Piscina destacada.
- **Paleta** (~9.8s, o ciclo do `demo.ts`): dois blocos de cor grandes lado a lado, "Alvo" (fixo) e "Você"
  (muda), e a barra de matiz (`HUE_TRACK`) com o botão indo e voltando como no `ModeDemo`. Quando para na cor
  certa, aparece a nota num selo `--teal`. Reaproveita `demoHue` de `paleta/demo.ts`. Cor-alvo fixa, escolhida
  a dedo (um azul médio, como no mockup). A nota mostrada é calculada com `scoreColors` (nada de número
  inventado). Quadro final: na cor certa, com a nota.

As prévias são decorativas: `aria-hidden="true"`, sem foco, sem texto que só exista nelas. O nome e a
descrição do jogo continuam fora da prévia.

### Movimento

- Token novo de curva com mola em `src/app.css` (ex.: `--ease-spring: cubic-bezier(.34, 1.56, .64, 1)`), usado
  no hover dos cards, nos elementos das cenas e na sanfona. Se for preciso a mesma curva em transições do
  Svelte, `backOut` de `svelte/easing` é o equivalente.
- Entrada da home: cards (ou linhas, no celular) entram em cascata subindo com mola, ~70ms entre um e outro,
  toda vez que a home monta (inclusive ao voltar de um jogo). Com movimento reduzido, nada.
- Movimento reduzido: as prévias ficam paradas no quadro final, a sanfona abre sem animação, sem cascata, sem
  translações no hover.
- As prévias só rodam com a aba visível (`document.visibilityState`).

### Fundo pontilhado

- Token em `src/app.css` com um padrão de pontos em SVG (data URI) sobre `--bg`, pontos de `--ink` com baixa
  opacidade, espaçamento ~22px (ver mockup). SVG e não `radial-gradient`, porque o tema proíbe gradiente.
- Aplicado ao `body`: vale para o site todo. O ponto do SVG usa a cor de `--ink` escrita no próprio token
  (data URI não lê variável CSS); é a única cor fixa, e fica no arquivo de tokens.

### Arquitetura

- `src/lib/games/<id>/Preview.svelte` para cada jogo (quiz, se-passou, impostor, paleta). Sem props
  obrigatórias além do que o relógio precisa (ver abaixo).
- `src/lib/games/previews.ts`: mapa `Record<GameId, Component<...>>` com as prévias. Só a home importa esse
  arquivo, então as páginas de jogo não carregam prévias. Como o tipo exige uma entrada por `GameId`, um jogo
  sem prévia quebra o `npm run check`.
- Relógio compartilhado (ex.: `#lib/utils/previewClock.svelte.ts`): classe com runes que expõe o tempo
  decorrido de uma cena, com `play()`/`stop()`, loop por `requestAnimationFrame`, pausa com a aba escondida e
  sem rodar com movimento reduzido. Quem decide se toca é o card (hover/foco no computador; aberto e visível
  no celular).
- Roteiro de cada cena como função pura (tempo decorrido → estado da cena), em `.ts` ao lado do
  `Preview.svelte`, testada com `node --test` em `tests/` (como `tests/paleta/demo.test.ts`). Um script npm
  novo roda esses testes e entra no CLAUDE.md.
- Um layout só, os dois arranjos por CSS: a mesma marcação serve para a Vitrine e para a Sanfona, trocando
  por `@media (min-width: 40rem)`. O JS só guarda qual jogo está aberto na sanfona e o que está tocando.
- Quando uma prévia toca:
  - Vitrine num aparelho com hover: enquanto o card está com hover ou foco.
  - Vitrine num aparelho sem hover (tablet largo): enquanto o card está visível na tela.
  - Sanfona: só o jogo aberto, enquanto visível na tela.
  Saber se o aparelho tem hover pode usar `MediaQuery` de `svelte/reactivity` com `(hover: hover)`. Só no
  cliente; o HTML pré-renderizado não depende disso.

### Acessibilidade

- Nada de interativo dentro de interativo. Computador: o card é um link (`aria-label` "Jogar {nome}", como
  hoje). Celular: a linha do topo é um `<button aria-expanded aria-controls>` e o "Jogar" é um link. Cada
  layout expõe só os seus controles (o que não vale numa largura fica fora da árvore de acessibilidade, com
  `display: none`, não só invisível).
- Painel fechado da sanfona: conteúdo fora do foco e do leitor de tela (ex.: `visibility: hidden` depois da
  transição, ou `inert` só no celular). No computador nada fica escondido.
- Foco visível em tudo (padrão do tema). Alvos de toque ≥ `--tap-size`, incluindo a linha da sanfona.

### Verificação

- `npm run check`, `npm run build` e o script novo de testes das prévias passam; `npm run paleta:test` continua
  passando.
- Conferir no navegador (dev ou preview), nas duas larguras, comparando com o mockup:
  - hover, quadro final parado e loop de cada prévia;
  - sanfona abrindo, fechando e com tudo fechado;
  - com movimento reduzido ligado: tudo parado e sem animação;
  - uma tela de jogo com o fundo pontilhado, para checar contraste e legibilidade.

### CLAUDE.md

- Estrutura: `Preview.svelte` e roteiro em cada jogo, `previews.ts`, relógio das prévias, testes novos.
- "Como adicionar um jogo novo": passo novo "prévia da home" (cena, roteiro testado, entrada em
  `previews.ts`), com as regras: conteúdo fixo e curto, quadro final informativo, `aria-hidden`, parada com
  movimento reduzido, cores com significado do tema (`--teal` acerto, `--orange` erro).
- Design: tokens novos (fundo pontilhado, curva de mola), a home em Vitrine/Sanfona e o padrão de hover dos
  cards da home.

## Calls meus (não discutidos com o usuário)

- Breakpoint 40rem (o que a home já usa) separa Vitrine e Sanfona.
- Primeiro jogo aberto por padrão na sanfona; estado não é lembrado entre visitas.
- Entrada em cascata ao montar a home, nas duas larguras (no mockup do celular as linhas apareciam ao rolar;
  com a sanfona tudo cabe em ~1,4 tela, então a cascata no carregamento basta).
- Conteúdo das cenas fixo e com dados reais do `data.json` (Austrália, África 54, Praia/Piscina).
- `previews.ts` separado do registro, para as páginas de jogo não carregarem prévias.
- "Em breve" continua: vagas na grade do computador, uma linha só no celular.
- Tablet largo sem hover: Vitrine com as prévias rodando enquanto visíveis (não há hover para disparar).
- Paleta: cor-alvo fixa; a nota vem de `scoreColors`. Se parar exatamente na cor der sempre 1000, o builder
  pode parar a barra uns graus antes para a nota ficar realista (9xx).
- A logo continua no `<h1>` (nome do site); o título "Mini games pra jogar com a galera." é um parágrafo de
  destaque.

## Deixado para o builder

- Nomes exatos de arquivos, classes e do script de testes.
- Como implementar a transição de altura da sanfona (ex.: `grid-template-rows: 0fr → 1fr`), desde que seja
  sutil, 150–250ms, sem quebrar o computador e respeitando movimento reduzido.
- Formato exato do relógio e do roteiro, se o `ModeDemo` do Paleta passa a usar o relógio compartilhado
  (opcional), e se a sombra do hover usa `--shadow-lg` ou um token novo maior.
- Tamanhos finos (alturas das telinhas, tamanho da logo), usando o mockup como referência.
