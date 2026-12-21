# Sintonia: dica escrita

Data: 2026-12-20. Estado: aprovado em 2026-12-20.

## Intenção

A galera joga pelo computador e, nos outros jogos de sala, digita tudo num campo de texto. No Sintonia a guia
falava a dica, e um jogador perguntou na hora "eu escrevo?". Era a coisa natural de esperar. Agora a guia digita a
dica, e ela aparece na tela de todo mundo. Ninguém fala mais a dica.

## Objetivos

- A guia escreve a dica num campo e envia. Todo mundo vê a dica, inclusive quem só está assistindo.
- Ninguém chuta antes de a dica chegar.
- A revelação mostra a dica junto do alvo e dos chutes.

Fora do escopo: pontuação, faixas, baralho de espectros, voltas e prévia da home (ela já mostra uma dica escrita).

## Abordagens

- **A. Dica dentro da rodada atual** (escolhida pelo usuário): o estado ganha `clue: string | null` e entra uma ação
  `clue`. A fase continua `guessing`. Muda pouco e, para quem joga, fica igual à B.
- **B. Fase nova `writing` antes de `guessing`**, como no Caô e no Meia palavra. É mais explícita, mas mexe em
  `leave`, `finish`, "Revelar agora", na troca de telas e em mais testes, e quem joga vê a mesma coisa.

## Regras

Combinadas com o usuário:

1. A guia digita a dica. Ela não é mais falada.
2. A barra de quem chuta fica travada até a dica chegar, com "Esperando a dica de <guia>".
3. "Trocar espectro" vale até a guia mandar a dica (antes valia até o primeiro chute).

Minhas propostas, para conferir:

4. A dica vai uma vez só e fica travada, como o caô e a resposta do Meia palavra.
5. A dica tem até 60 caracteres. Espaços repetidos viram um só, as pontas são aparadas e dica vazia é recusada.
6. O campo diz "Uma palavra ou frase curta. Nada de número." É só um aviso: o app não bloqueia número.

## Servidor (`src/lib/games/sintonia/`)

- `types.ts`: `clue: string | null` em `SintoniaState` e `SintoniaView`. Ação
  `{ type: 'clue'; text: string; turn: number }`.
- `rules.ts`: `MAX_CLUE_LENGTH = 60` e `cleanClue(raw)`.
- `module.ts`:
  - `withNewSpectrum` zera `clue`, então espectro novo e rodada nova começam sem dica.
  - Ação `clue`: só da guia, só em `guessing`, só sem dica ainda, texto limpo e não vazio. Não sobe o `turn`.
  - `guess` é recusado enquanto `clue` é `null`.
  - `skip` é recusado quando já tem dica. Antes a condição era "alguém já chutou", o que sem dica não acontece mais.
  - `view.clue`: a dica para todo mundo em `guessing` e `revealed`, `null` em `end`. `canSkip` passa a ser
    `guessing && isGuide && clue === null`.
  - "Revelar agora" e a guia saindo no meio da rodada ficam como estão: revela mesmo sem dica.
- `src/lib/sala/protocol.ts`: `PROTOCOL_VERSION` sobe de 3 para 4, porque muda o formato do estado salvo.

## Página (`src/routes/sintonia/+page.svelte`)

- **Guia sem dica**: card amarelo "Sua vez de guiar", espectro com as faixas, campo de texto com contador perto do
  limite (como o do Caô), botão "Enviar dica" e "Trocar espectro".
- **Guia com dica**: card com "Sua dica", o texto enviado e "Agora é esperar a galera chutar."
- **Quem chuta sem dica**: espectro sem ponteiro, "Esperando a dica de <guia>…" e nenhum botão "Travar chute".
- **Quem chuta com dica**: dica em destaque acima da barra ("Dica de <guia>"), barra interativa e "Travar chute".
- **Quem só assiste**: vê a dica quando ela chega.
- **Revelação**: dica no card do espectro.
- A chave da tela inclui a chegada da dica, então a tela troca com a transição normal.
- Card de abertura: "Um vê o ponto secreto num espectro e escreve uma dica. O resto desliza a barra tentando
  acertar onde cai."

## Testes (`tests/sintonia/module.test.ts`)

- Só a guia manda a dica, só uma vez. Dica vazia é recusada e dica longa é cortada.
- Chute antes da dica é recusado.
- "Trocar espectro" é recusado depois da dica, e o espectro novo começa sem dica.
- `view.clue` aparece para todo mundo depois do envio e some em `end`. `canSkip` segue a dica.
- `parseAction` aceita `clue` com texto e recusa sem texto.
- Os testes que já existem passam a mandar a dica antes dos chutes.

## Fica com quem implementar

Texto exato dos cards e do placeholder, estilo do destaque da dica e se a linha da guia na lista de status mostra
"escrevendo".
