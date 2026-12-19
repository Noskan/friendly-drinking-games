# Paleta na sala: resultado, ritmo e notas

Design curto. Data: 2026-12-18. Estado: aprovado pelo usuário em cima do mockup
`.superpowers/brainstorm/234015-1797637864/content/resultado-ritmo-notas.html` (fora do git).

Muda três decisões de `2026-12-18-paleta-sala-design.md`: o desenho do resultado (regra 7), o tempo fixo de 8s
(regra 3) e a nota da rodada escondida também no fim (regra 9).

## Intenção

O resultado da rodada saiu como mistura de duas opções do mockup antigo, e a posição ficou pequena. O usuário quer a
opção C (a posição escrita e as cores maiores), quer que o anfitrião controle o ritmo da revisão e sentiu falta da
nota de cada rodada no resumo do fim.

## Como fica

### Resultado da rodada

De cima para baixo:

1. Topo: tempo ou botão (ver "Ritmo").
2. Nos modos de figura, o nome do time ou da marca.
3. "Era essa" e "Você fez", do mesmo tamanho (130px de altura, eram 96px).
4. Card com a posição por extenso: "5º de 12 nessa rodada". Em 1º, o card é amarelo.
5. "Da mais perto à mais longe": miniaturas em 4 colunas, com a posição no canto e o nome embaixo. Você com borda
   grossa e nome sublinhado, o 1º com a posição em amarelo. As miniaturas crescem com pouca gente.

### Ritmo

O anfitrião escolhe na espera (e em "Trocar modo ou tempos"), depois dos tempos de hoje:

- Caixa **"Eu passo as rodadas"**, desligada por padrão.
- Desligada: barra **"Tempo de revisão"**, de 3 a 30s, padrão 8s.
- Ligada: a barra some, e o resultado espera.

| Situação | Topo do resultado |
| --- | --- |
| Com o tempo | "Próxima em 5,0s" (na última, "Placar em 5,0s") |
| Na mão, anfitrião | Botão "Próxima" (na última, "Ver placar") |
| Na mão, os outros | "Esperando Ana passar." |
| Na mão, anfitrião sem conexão e 30s de resultado | "Ana caiu. Passe você." e o botão |

Na última rodada na mão, o placar aparece para todos quando o anfitrião toca em "Ver placar". Quem espera na sala
vê o ritmo no resumo das escolhas.

### Notas no resumo

- "Suas rodadas": posição e nota ("2º 517").
- Rodada aberta: a sua nota no card de posição ("2º de 4", "517 de 1.000") e a de cada um embaixo do nome.
- Durante a partida, só a posição. O servidor só manda nota de rodada quando a partida acaba.

## Abordagens

1. **Cada rodada fechada guarda quando o resultado acaba, `nextAt` (escolhida).** Com o tempo, já nasce com a hora;
   na mão, nasce `null` e a ação `next` preenche. A fase continua função pura da visão e da hora do servidor.
2. Tempo de resultado "infinito" com um botão que adianta. Precisaria de um número mágico e deixaria a barra de tempo
   mentindo.
3. Mensagem nova na sala genérica ("avançar"). Mexe no contrato de todos os jogos por uma regra só do Paleta.

## Escolhas técnicas

- O módulo não sabe quem está conectado. O servidor aceita `next` do anfitrião a qualquer momento e de outro jogador
  só 30s depois de a rodada fechar; a tela só mostra o botão aos outros se o anfitrião estiver sem conexão.
- `next` leva a rodada: dois toques, ou dois celulares ao mesmo tempo, passam uma rodada só.
- Na mão, a partida só acaba (`isOver`) depois do "Ver placar". Anfitrião que sai de vez passa o lugar ao próximo,
  que ganha o botão.
- Estado salvo e escolhas mudam de formato: `PROTOCOL_VERSION` vai a 2. No deploy, as salas abertas de todos os jogos
  zeram e as páginas abertas pedem para recarregar.

## Fora do escopo

- Modo sozinho, modos, fórmula da nota, ranking final, contrato `GameModule`, `room.ts`, Chutômetro e Impostor.
- Botão para adiantar o tempo no ritmo automático.

## Anti-objetivos

- Nota de rodada na visão antes do fim da partida.
- Partida parada para sempre porque o anfitrião caiu.
- Um toque passando duas rodadas.
