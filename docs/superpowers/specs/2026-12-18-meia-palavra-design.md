# Meia palavra

Data: 2026-12-18. Estado: aguardando aprovação do usuário.

## Intenção

Jogo de sala em que a tela mostra o começo de uma frase famosa e cada um escreve o resto no próprio celular. Ideia do
usuário: ditados populares e falas de filmes, cortados cedo para não ficar fácil. "Casa de ferreiro," pede "espeto de
pau", não só "pau"; "Luke, eu" pede "sou o seu pai".

A graça está em dois momentos: lembrar a frase sob pressão e ver, na revelação, o que cada um inventou.

Nome: de "para bom entendedor, meia palavra basta".

## Regras

Ditas ou aprovadas pelo usuário:

1. Em sala, cada um no próprio celular. A resposta é texto livre.
2. A categoria fica à mostra enquanto as pessoas escrevem.
3. Número fixo de rodadas, com pontos. Ninguém é eliminado.
4. Uma tentativa por rodada, em segredo. A tela mostra quem já enviou e quem falta, nunca o conteúdo.
5. Revela quando todos enviaram ou quando o tempo acaba.
6. Acertou: 2 pontos. O primeiro a acertar ganha 1 extra.
7. A correção é automática e perdoa acento, maiúscula, pontuação e erro pequeno de digitação.
8. O anfitrião pode aceitar uma resposta que o app recusou.
9. A revelação mostra a resposta de todo mundo.

Propostas minhas, para conferir:

10. De 2 a 12 pessoas.
11. Rodadas: 5, 10, 15 ou 20 (padrão 10). Tempo: 15, 30, 45 ou 60 segundos (padrão 30). O anfitrião escolhe na espera e
    antes de "Jogar de novo".
12. No fim do tempo, o que estiver digitado vai sozinho. Essa resposta vale 2 pontos, mas não concorre ao extra: nesse
    instante a ordem de chegada seria sorte de rede.
13. O anfitrião também pode **recusar** uma resposta aceita. Serve para desfazer um toque errado e para quando a
    tolerância do app foi longe demais.
14. Aceitar ou recusar refaz os pontos da rodada, inclusive o extra: ele vai para a resposta válida que chegou primeiro.
15. O anfitrião passa para a próxima frase. Se ele cair, outro jogador pode passar depois de 30 segundos (regra do
    Paleta).
16. O anfitrião pode pular uma frase antes da revelação. A rodada não conta.
17. Frase já usada não volta até todas acabarem. O histórico fica no celular do anfitrião, como no Chutômetro.
18. Quem sai deixa de jogar e mantém os pontos no placar. Com menos de 2 pessoas, a partida acaba.
19. "Encerrar partida" durante a escrita descarta a rodada aberta; na revelação, os pontos dela contam.

## Correção

Antes de comparar, o app prepara a resposta digitada e cada resposta cadastrada do mesmo jeito:

1. Tira acento, maiúscula, pontuação e espaço sobrando.
2. Tira artigos (o, a, os, as, um, uma, uns, umas), desde que sobre alguma palavra.
3. Iguala formas faladas: pra/pro a "para", tá a "está", tô a "estou", cê a "você".

Se a pessoa repetiu o começo da frase, inteiro ou só as últimas palavras, essa parte é ignorada.

Depois conta quantas letras precisam mudar (trocar, pôr, tirar ou inverter duas vizinhas). O limite depende do tamanho
da resposta certa já preparada, contando os espaços:

| Tamanho | Letras perdoadas |
| --- | --- |
| até 4 | 0 |
| 5 a 11 | 1 |
| 12 a 17 | 2 |
| 18 ou mais | 3 |

Vale a resposta principal ou qualquer variante cadastrada. Exemplos conferidos num rascunho, que viram testes:

| Começo | Digitado | Resultado |
| --- | --- | --- |
| Casa de ferreiro, | espeto de pal | aceita |
| Casa de ferreiro, | casa de ferreiro, espeto de pau | aceita |
| Casa de ferreiro, | o espeto é de pau | aceita |
| Casa de ferreiro, | espeto de aço | recusa |
| Casa de ferreiro, | ele usa espeto de pau | recusa (a mesa decide) |
| Luke, eu | sou seu pai | aceita |
| Luke, eu | sou seu tio | recusa |
| Já acabou, | jesica | aceita |
| Penso, | logo desisto | recusa |
| Água mole em pedra dura, | tanto bate ate q fura | aceita |

## Conteúdo

Cerca de 20 frases por categoria, 180 no total:

| Categoria | Exemplo |
| --- | --- |
| Ditado popular | Casa de ferreiro, / espeto de pau |
| Filmes e séries | Luke, eu / sou o seu pai |
| Música brasileira | Quando eu digo que deixei de te amar, / é porque eu te amo |
| Bordão de TV | Não contavam com / a minha astúcia |
| Propaganda | Para todas as outras, / existe Mastercard |
| Meme | Já acabou, / Jéssica |
| Infância | Hoje é domingo, / pede cachimbo |
| Frase histórica | Se é para o bem de todos e felicidade geral da nação, / diga ao povo que fico |
| Futebol | Bem, amigos / da Rede Globo |

Critérios para uma frase entrar:

- O começo identifica uma frase só e não entrega a resposta.
- A resposta tem pelo menos duas palavras de conteúdo. Bordão curto é exceção ("Jéssica").
- Vale a versão que o povo fala. A versão original, quando é diferente, entra como variante.
- Filme usa a fala da dublagem brasileira ou a forma consagrada no Brasil.
- Música usa um verso só.
- Nada de ditado ofensivo.
- Cada frase é conferida na web antes de entrar. Na dúvida, fica fora.

Onde ajuda, a frase tem uma **origem** que aparece só na revelação ("Star Wars: O Império Contra-Ataca").

## Telas

Mockup: `.superpowers/brainstorm/472345-1797643023/content/meia-palavra.html` (fora do git).

- **Espera:** as telas comuns da sala, com as escolhas de rodadas e tempo.
- **Escrever:** barra de tempo, categoria, começo da frase em letra grande, campo de texto e "Enviar". Embaixo, quem já
  enviou. O anfitrião tem "Pular frase" e "Encerrar partida".
- **Enviado:** a sua resposta no lugar do campo, e quem falta.
- **Revelação:** a frase completa, com a origem. Uma lista só, com a resposta, os pontos da rodada e o total de cada
  um: primeiro quem acertou, por ordem de chegada; depois quem errou; por último quem não respondeu. O anfitrião tem
  "Aceitar" ou "Recusar" em cada resposta e "Próxima frase" grudado no rodapé. Resposta aceita pela mesa leva etiqueta.
- **Fim:** o ranking comum (`FinalScoreboard`), as escolhas e "Jogar de novo" para o anfitrião.

Cor do jogo: `teal`. Emoji: 💬. Descrição na home: "A frase começa, você termina. Ditado, filme, meme e mais."

## Abordagens

**Como corrigir** (o usuário seguiu com a recomendada):

1. **Comparação aproximada (escolhida).** Quando erra, é por rigor, e "Aceitar" resolve.
2. Palavras-chave por frase. Perdoa mais, mas dá ponto para "pau de espeto" e exige marcar frase por frase.
3. IA como juiz. Custo, demora e chave de acesso para cuidar.

**Como controlar o tempo** (escolha técnica minha):

1. **Padrão do Paleta (escolhida).** O estado guarda a hora em que a rodada abriu; os celulares calculam o prazo pela
   hora do servidor, mandam o que falta e avisam para fechar. O servidor só confere a hora.
2. Alarme do servidor. O único alarme da sala já cuida da limpeza, e mudar isso mexeria em todos os jogos.
3. Sem tempo, só com "Revelar agora". Deixa a mesa refém de quem travou.

## Como se encaixa no projeto

Novo em `src/lib/games/meia-palavra/`:

| Arquivo | Papel |
| --- | --- |
| `types.ts` | frase, categoria, estado, ações e visão |
| `data.json` | categorias e frases: `id`, `category`, `start`, `answer`, `accept?`, `source?` |
| `match.ts` | correção (seção acima), pura |
| `rules.ts` | pontos da rodada, placar, opções de rodadas e tempo, validação do `data.json` |
| `timeline.ts` | prazo e o que o celular manda sozinho |
| `logic.ts` | dados validados no build |
| `module.ts` | `createMeiaPalavraModule(data)`: módulo da sala |
| `preview.ts`, `Preview.svelte` | prévia da home |

Também entram a página `src/routes/meia-palavra/+page.svelte`, os testes em `tests/meia-palavra/` e
`tests/previews/meia-palavra.test.ts`.

Mudanças no que já existe, todas pequenas:

- `protocol.ts`, `server/modules.ts`, `games/index.ts`, `previews.ts`, `sala:test` e `CLAUDE.md`: registro do jogo.
- `normalizeText` sai de `cao/rules.ts` para `#lib/utils/text.ts`. O Caô passa a importar de lá, sem mudar de
  comportamento.
- `drawQuestion`, do Se passou, passa a aceitar qualquer item com `id` e `category`. O sorteio continua igual.
- `TimerBar` sai do Paleta para `#lib/components/`, com `formatSeconds` em `#lib/utils/format.ts`.

`PROTOCOL_VERSION` não sobe: um jogo novo não muda o formato das salas que já existem.

### Estado e ações

Fases: `writing`, `revealed`, `end`. Toda ação leva o `turn` da frase na tela, e o servidor recusa ação atrasada.

| Ação | Quem | Quando vale |
| --- | --- | --- |
| `answer` (texto) | quem joga e ainda não enviou | até o prazo mais 1,5s de folga |
| `close` | qualquer jogador (automático) | depois da folga, ou se todos os que restam enviaram |
| `judge` (pessoa, vale ou não) | anfitrião | na revelação, para quem respondeu |
| `skip` | anfitrião | na escrita |
| `next` | anfitrião, ou outro jogador após 30s | na revelação |

- O servidor guarda as respostas em ordem de chegada, e os pontos da rodada são função pura delas. Por isso aceitar e
  recusar não deixam o placar torto.
- Resposta que chega depois do prazo, dentro da folga, não concorre ao extra.
- Resposta com mais de 80 caracteres é cortada. Campo vazio não envia.

## Testes

- `match`: a tabela de exemplos, variantes, artigos, começo repetido e os limites de tamanho.
- `data`: toda frase aceita a própria resposta; nenhum começo repetido; nenhum começo contém a resposta; variante que o
  app já aceitaria sozinha é erro.
- `module`: revelação com todos, por prazo e depois de uma saída; ordem de chegada; extra refeito ao aceitar e recusar;
  ação atrasada ou de quem não pode; fim por rodadas, por saída e por "Encerrar".
- `module`, segredo: antes da revelação, a visão não contém resposta certa, variantes, origem nem texto alheio.
- Prévia da home contra o `data.json`.
- Partida de verdade no navegador, com dois celulares simulados no servidor local.

## Fora do escopo

- Modo de um celular só.
- Escolher categorias na sala.
- Votação da mesa, dica e mais de uma tentativa.
- Frases escritas pelo grupo.

## Seria falha mesmo funcionando

- A resposta certa, ou a de outra pessoa, chegar ao celular antes da revelação.
- Resposta certa recusada com frequência: o anfitrião viraria corretor.
- Partida parada porque um celular travou ou o anfitrião caiu.
- Frase com citação errada ou com duas respostas possíveis.

## Fica com quem constrói

Cores das categorias (são 9 para 8 cores disponíveis, então uma se repete), textos curtos da tela, animação da prévia e
organização interna dos componentes.
