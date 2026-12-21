# Relâmpago

Data: 2026-12-21. Estado: aprovado em 2026-12-21 (mockup em `.superpowers/brainstorm/3696220-1797819677/`).

## Intenção

Nenhum jogo do site testa reflexo ou coordenação: tudo é saber, ler alguém ou escrever. O Relâmpago é uma sequência
de provas de poucos segundos que todo mundo faz junto, cada um no seu aparelho. Não precisa saber nada, e a galera
piora a cada rodada.

## Regras

Aprovadas pelo usuário (mockup de 2026-12-20, "com as 3 categorias de jogo"):

1. Em sala. Cada rodada sorteia uma prova. Vale clique, toque ou espaço.
2. Três provas:
   - **Sinal verde**: a tela fica laranja ("Espere…") e, num instante sorteado, verde ("AGORA!"). Ganha o reflexo
     mais rápido. Clicou antes do verde: queimou.
   - **Cronômetro cego**: um relógio começa do zero e some depois de 3 segundos. Pare o mais perto de 10,00s.
   - **Metralhadora**: mais cliques em 5 segundos.
3. O tempo é medido no próprio aparelho: a internet lenta de um não atrapalha.
4. O pior resultado da prova perde um copinho. Queimou ou não fez conta como o pior. Empate no pior: todos perdem.
5. 3 copinhos. Zerou, assiste. O último com copinho ganha.
6. Entre as provas, o resultado fica na tela uns segundos e a próxima começa sozinha.

Decisões minhas, para conferir:

7. De 2 a 12 pessoas.
8. Se todos os vivos empatam no pior (ex.: todo mundo queimou), ninguém perde (regra do Chutômetro).
9. Reflexo abaixo de 0,1s conta como queimou: ninguém reage tão rápido, foi chute.
10. Sinal verde: o verde vem entre 1,5s e 5s depois do "Espere…". Sem clique até 2s depois do verde: "não clicou".
11. Cronômetro cego: sem parar até 20s, "não parou".
12. Provas saem em rodízio: as três aparecem em ordem sorteada antes de repetir, e nunca a mesma duas vezes seguidas.
13. Antes de cada prova, 5s com o nome, a instrução e a contagem ("Prepare-se", 3, 2, 1). Depois do resultado, 7s até
    a próxima.
14. Sem escolhas na espera. Quem entra no meio joga na próxima partida. Quem sai perde os copinhos; a partida acaba
    quando sobra 1. A anfitriã pode encerrar a qualquer hora.

## Relógio

O servidor não tem despertador, então segue o padrão do Paleta:

- A prova guarda `openedAt` (hora do servidor). As bordas saem dela: `goAt = openedAt + 5s`; no Sinal verde,
  `signalAt = goAt + atraso sorteado`; `deadline` é `signalAt + 2s`, `goAt + 20s` ou `goAt + 5s` conforme a prova.
- A fase na tela é função pura da visão e de `client.serverNow()`: resultado anterior (antes de `openedAt`),
  anúncio, prova, esperando a galera.
- O aparelho mede com `performance.now()` a partir do quadro em que a tela mudou (verde, relógio andando) e manda o
  número uma vez. A Metralhadora manda sozinha no fim dos 5s.
- Quando todos os vivos mandaram, ou o prazo passou com folga (1,5s), os aparelhos mandam `close`. O servidor
  confere a hora, fecha a prova, tira os copinhos e já sorteia a próxima com `openedAt = agora + 7s`.
- O atraso do Sinal verde está na visão (o aparelho precisa dele). Dá para trapacear abrindo o código; entre amigos,
  aceitável.

## Servidor (`src/lib/games/relampago/`)

- `types.ts`: provas, estado, ações e visão.
- `rules.ts`: tempos, faixas válidas de cada prova, quem perde, ordem do resultado, placar final, textos dos valores.
- `timeline.ts`: bordas da prova, fase em `now`, o que o aparelho manda sozinho (`close`).
- `module.ts`: `createRelampagoModule()`. Ações `result` (`value: number | null`) e `close`, com o número da prova.
  Na prova aberta, a visão só diz quem já mandou.

## Página e home

- Página `src/routes/relampago/+page.svelte`, com uma peça por prova: `SinalVerde.svelte`, `CronometroCego.svelte`,
  `Metralhadora.svelte`, e `ProvaResultado.svelte` (linhas com tempo e copinhos).
- Registro: `relampago`, ⚡, amarelo, depois do Vai na onda. Prévia na home: Sinal verde (laranja, verde, resultado
  com quem queimou).
