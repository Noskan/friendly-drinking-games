# Paleta: escolha de modo e modo Brasileirão Série A

Design curto. Aprovado pelo usuário em 2026-12-17 ("continua", em resposta à proposta).

## Intenção

O Paleta ganha uma escolha de modo no front: **Clássico** (o que já existe) e **Brasileirão Série A** (o
modo Escudos com a lista da Série A 2026). O modo novo precisa funcionar de ponta a ponta: sozinho e com
código, rodada, resultado e resumo. Os escudos já existem em `src/lib/games/paleta/escudos/` (13 clubes,
região da cor-alvo em `currentColor`).

## Decidido com o usuário

- Os dois modos aparecem como cards depois de "Criar partida" ou "Jogar sozinho", antes do slider de
  rodadas. Quem entra com código cai no modo de quem criou; o nome do modo aparece na tela do código.
- Brasileirão: sem fase de memorização. Depois do "Se prepara, 3, 2, 1" vem o escudo com a região vazada
  pintada ao vivo pela cor das barras, que começam numa cor sorteada.
- O nome do time aparece na rodada: o desafio é lembrar a cor, não reconhecer o escudo.
- Resultado e resumo mostram o escudo pintado com a cor certa e com o palpite.
- Tempos iguais aos do clássico (ajuste de 10s com código, sem tempo sozinho), sem a memorização.
- De 3 a 10 rodadas, escudos sorteados sem repetir.
- Branch própria a partir da `main`, sem misturar com os commits da sessão do Paleta.

## Abordagens

1. **Usar o encaixe de modos que já existe (escolhida).** `PaletaModeLogic` ganha o Brasileirão
   (`codeIndex` 1), o mapa `modo → componente` ganha `EscudoSwatch`. Rodada, barras, nota, relógio e
   código não mudam.
2. Rota separada `paleta/escudos/`: duplicaria telas e estado. Descartada.
3. Modo genérico "Escudos" com a liga como opção: mais escolhas na tela para uma lista só. Fica para
   quando houver uma segunda lista.

## Calls do builder

- `PaletaModeLogic` ganha `name` e `blurb` (texto do card do modo). `PaletaRound` ganha `label?` (nome do
  time), mostrado acima do escudo no ajuste e no resultado, e na linha do resumo.
- Sorteio do Brasileirão: `shuffle(lista, rng).slice(0, rodadas)` e depois uma posição inicial de barras
  por rodada com o mesmo sorteio do clássico. Essa ordem de chamadas é contrato do código. Mudar a lista
  de escudos muda o sorteio entre versões do site (aceito; dentro de uma versão todos jogam igual).
- O sorteio do clássico não muda: um teste fixa o resultado de uma semente.
- A escolha de modo fica guardada ao voltar para o início (jogar de novo não volta para o clássico).
- O escudo é desenhado inline (`{@html}`) num quadro branco com borda. Os ids internos do SVG ganham um
  sufixo por instância, porque o mesmo escudo aparece duas vezes na tela (par do resultado).
- Os SVGs da partida são carregados no começo dela, para não piscar na troca de tela.
- Código antigo (de antes do modo novo) que receber um código do Brasileirão diz "código não existe":
  aceito, quem recarrega a página entra.

## Fora

- Créditos dos escudos na tela (são domínio público no Commons).
- Outras ligas.
