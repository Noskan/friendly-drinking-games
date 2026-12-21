# Vai na onda

Data: 2026-12-21. Estado: aprovado em 2026-12-21 (mockup em `.superpowers/brainstorm/3696220-1797819677/`).

## Intenção

Os jogos do site cobram conhecimento (Quiz, Se passou, Chutômetro, Meia palavra, Caô) ou leitura de uma pessoa
(Sintonia). Falta um jogo sem resposta certa, que nivele a mesa: quem não manja de trivia joga de igual. No Vai na
onda, a tela mostra uma categoria ("Uma fruta vermelha") e cada um escreve o que acha que **a maioria** vai escrever.
É o espelho do Não sobre, que está na fila: lá não pode repetir; aqui a graça é repetir.

## Regras

Aprovadas pelo usuário (mockup e conversa de 2026-12-20/21):

1. Em sala, cada um no próprio aparelho. Tudo digitado (a galera joga pelo computador).
2. Uma resposta por rodada, em segredo. A tela mostra quem já enviou, nunca o conteúdo.
3. Revela quando todos enviaram ou o tempo acaba. No fim do tempo, o que estiver digitado vai sozinho.
4. Respostas iguais se juntam sozinhas: perdoa acento, maiúscula, pontuação, artigo, plural e erro pequeno de
   digitação.
5. **1 ponto por pessoa que escreveu igual a você** (grupo de 3 dá +2 para cada). Sozinho: zero.
6. O maior grupo (com 2 ou mais) é "A onda", em amarelo. Grupo de uma pessoa leva o chip laranja "sozinho(a)".
7. A anfitriã junta grupos que o app não pegou ("água" e "garrafa de água"): toca "Juntar" num grupo e "Juntar
   aqui" no outro. Os pontos da rodada se refazem na hora, para todo mundo.
8. Número fixo de rodadas, ninguém sai. Mais pontos no fim ganha.
9. Rodadas 5, 8, 10 ou 12 (padrão 8). Tempo 20, 30, 45 ou 60 segundos (padrão 30).

Decisões minhas, para conferir:

10. De 3 a 12 pessoas (com 2, ou os dois batem ou ninguém pontua).
11. "Separar": a anfitriã desfaz uma junção (grupo juntado à mão volta aos grupos do app). Mesmo espírito do
    Aceitar/Recusar do Meia palavra, que também desfaz.
12. Quem não respondeu fica fora dos grupos e leva zero, listado como "não respondeu".
13. O resto segue o Meia palavra: a anfitriã passa a rodada (outro jogador pode passar se ela cair, depois de 30s),
    pode pular a categoria antes de revelar, categoria usada não volta até todas acabarem (histórico no aparelho da
    anfitriã), quem sai mantém os pontos e a partida acaba com menos de 3.
14. Resposta de até 40 letras.

## Agrupamento

Chave de cada resposta: texto normalizado (`normalizeText`), sem artigo inicial ou solto (o, a, os, as, um, uma,
uns, umas, se sobrar palavra), com o "s" final tirado de cada palavra de mais de 3 letras.

Duas respostas são a mesma se as chaves são iguais, ou se a menor tem 6 letras ou mais e elas diferem em 1 letra
(trocar, pôr, tirar ou inverter vizinhas), 2 letras a partir de 12. Palavras curtas precisam bater certinho:
"pato" e "gato" ficam separados. Grupos são transitivos (se A = B e B = C, os três se juntam).

| Respostas | Grupos |
| --- | --- |
| morango, Morango!, morangos, o morango | 1 |
| maçã, maca, maçãs | 1 |
| melancia, melansia | 1 |
| pato, gato | 2 |
| água, garrafa de água | 2 (a anfitriã junta) |

O rótulo do grupo é o texto mais escrito (empate: o que chegou primeiro). Se o grupo tem textos diferentes, a
revelação mostra "Escreveram: …".

## Conteúdo

`data.json` com 8 categorias e 25 categorias-pergunta em cada (200). Boa pergunta tem uma resposta óbvia e algumas
quase óbvias ("Uma fruta vermelha": morango, maçã, cereja). Sem pergunta que dependa de saber algo que nem todo mundo
sabe. Categorias: Comida, Casa, Bichos, Brasil, Famosos, Rolê, Vida adulta e Infância.

## Servidor (`src/lib/games/vai-na-onda/`)

- `types.ts`: categorias, perguntas, estado, ações e visão.
- `group.ts`: chave, comparação e agrupamento (puro). A distância de edição sai de `meia-palavra/match.ts` para
  `#lib/utils/text.ts` (`editDistance`), usada pelos dois.
- `rules.ts`: opções, limite de texto, pontos por grupo, validação do `data.json`.
- `timeline.ts`: prazo, o que o aparelho manda sozinho e quem pode passar (mesmo padrão do Meia palavra).
- `module.ts`: `createVaiNaOndaModule(data)`. Ações `answer`, `close`, `merge`, `split`, `skip`, `next`, todas com o
  `turn` da pergunta. Cada resposta guarda o grupo do app (`auto`) e o atual (`group`); `merge` move um grupo para
  outro, `split` devolve cada resposta ao grupo do app. Na escrita, a visão não leva texto alheio.

## Página e home

- Página `src/routes/vai-na-onda/+page.svelte` no molde do Meia palavra. `OptionPicker` sai de `meia-palavra/` para
  `#lib/components/` (os dois usam).
- `GroupList.svelte`: grupos da revelação, com os botões da anfitriã (Juntar, Juntar aqui, Separar, Cancelar).
- Registro: `vai-na-onda`, 🌊, azul, depois do Meia palavra. Prévia na home: a categoria, três respostas e o
  agrupamento ("morango" com dois nomes, "cereja" sozinha).
