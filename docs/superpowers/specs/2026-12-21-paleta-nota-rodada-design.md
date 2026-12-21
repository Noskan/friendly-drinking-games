# Paleta na sala: nota de cada um a cada rodada

Mudança pequena. Decidida em 2026-12-21.

## Por quê

Nas partidas, a galera não presta atenção no resumo do fim, que é o único lugar onde aparecem as notas. Quem joga
quer ver a nota de cada um logo depois da rodada.

Isso desfaz a decisão de 2026-12-18 ("durante a partida, só a posição, sem nota").

## O que muda

- **Resultado da rodada** (tela `result` da `PaletaSala`): no mural, a nota da rodada (0 a 1.000) de cada jogador
  fica **embaixo do nome**, igual ao diálogo de rodada do resumo do fim.
- **Card de posição** de quem vê: "6º de 12 · 517 de 1.000" (o mesmo formato do diálogo do resumo) no lugar de
  "6º de 12 nessa rodada".
- **Servidor**: `closedView` (`src/lib/games/paleta/module.ts`) manda a nota em todo resultado, não só com a partida
  acabada.

## O que não muda

- Placar do fim: o total continua aparecendo só no fim (soma das notas). Nada de total acumulado durante a partida.
- Resumo do fim ("Suas rodadas" e o diálogo de cada rodada): continua igual.
- Jogo sozinho e prévia da home.

## Abordagens consideradas

- **Qual número**: nota da rodada (escolhida), total acumulado (recusado: o mural é ordenado pela rodada, e o 1º
  apareceria com um número menor que o do 3º) ou as duas (recusado: mais coisa na tela).
- **Onde**: embaixo do nome (escolhida no mockup) ou ao lado (recusado: com 4 miniaturas por linha, nome comprido
  fica cortado, ex.: "Gabri…").
- **Quem calcula**: o servidor manda a nota que já está no estado (escolhida). Recusado: o celular calcular a nota com
  a cor certa e o palpite, porque duplicaria a regra e o servidor é quem manda.

## Restrições

- Estado salvo não muda. A visão continua com o mesmo formato (a `score` vem preenchida mais cedo), então
  **não sobe `PROTOCOL_VERSION`**. O CI publica o servidor antes do site.

## Decisões minhas (o usuário pode corrigir)

- `PaletaSalaResult.score` passa de `number | null` para `number`. O parâmetro `scores` de `muralEntries` e do snippet
  `roundResult` some, e o `score` de `PositionCard` e `Mural` vira obrigatório.
- Teste do módulo: onde hoje se confere que a nota vem `null` durante a partida, passa a conferir que ela vem igual a
  `scoreColors(alvo, palpite)` já no primeiro resultado.
- Atualizar a memória `project-paleta-sala` com a decisão nova.
