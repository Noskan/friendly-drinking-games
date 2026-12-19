# Paleta: modo Bandeiras

Design curto. Data: 2026-12-18. Aprovado pelo usuário no mesmo dia (design e lista).

## Intenção

Quarto modo do Paleta, com bandeiras de países. Mesma graça do Brasileirão e das Marcas: lembrar a cor de algo
conhecido. Uma cor da bandeira vem vazada e o jogador pinta de cabeça. O nome do país aparece sempre: o desafio é
a cor, não reconhecer a bandeira.

## Decidido com o usuário

- Modo de bandeiras de países, sempre com o nome do país.
- A cor vazada é **sorteada** entre as cores da bandeira: o Brasil ora pede o verde, ora o amarelo, ora o azul.

## Abordagens

1. Uma cor fixa por bandeira, como nas Marcas. Mais simples, mas cada país vira um desafio só.
2. **Uma cor sorteada por vez (escolhida).** Mais partidas sem repetir desafio. Pede mais curadoria e um ajuste no
   sorteio para não repetir país.
3. Bandeira inteira, 2 ou 3 cores na mesma rodada. Mudaria tempo, nota e telas da sala.

## Como funciona

- Card "Bandeiras" na escolha de modo, depois de Marcas: "Pinte a cor que falta na bandeira, de cabeça."
- Sozinho e em sala, de 3 a 10 rodadas, sem memorização. Tempos, barras, nota e resultado não mudam.
- Sorteio: primeiro os países, sem repetir na partida, depois uma cor de cada um. Todo país tem a mesma chance,
  tenha uma cor ou três.
- O nome aparece onde os outros modos já mostram: pintando, no resultado, no resumo e no detalhe da rodada. Só o
  país ("Brasil"), sem dizer qual cor falta.
- Contorno preto fino em volta da bandeira, na proporção dela (a da Suíça é quadrada, a do Catar é comprida), em
  todos os tamanhos. Sem ele, o branco do Japão ou da França some no quadro branco.

## Lista: 50 países, 76 desafios

Gabarito = cor do arquivo do Wikimedia Commons, tudo em domínio público. Os 76 já passaram pelas funções do
pipeline atual num teste fora do projeto (109 KB de SVG no total, baixados sob demanda).

| Região | Países e cores |
| --- | --- |
| América do Sul | Brasil (verde, amarelo, azul), Argentina (azul-claro), Uruguai (azul), Paraguai (azul), Chile (azul, vermelho), Colômbia (amarelo, azul), Venezuela (amarelo, azul), Bolívia (verde, amarelo), Peru (vermelho) |
| América do Norte e Caribe | Estados Unidos (azul, vermelho), Canadá (vermelho), Jamaica (verde, amarelo), Cuba (azul), Bahamas (turquesa, amarelo) |
| Europa | Portugal (verde, vermelho), França (azul, vermelho), Itália (verde, vermelho), Alemanha (amarelo, vermelho), Holanda (azul), Bélgica (amarelo), Suíça (vermelho), Suécia (azul, amarelo), Noruega (azul, vermelho), Dinamarca (vermelho), Finlândia (azul), Islândia (azul), Irlanda (verde, laranja), Reino Unido (azul, vermelho), Grécia (azul), Ucrânia (azul, amarelo), Rússia (azul), Romênia (azul, amarelo) |
| Ásia e Oceania | Turquia (vermelho), Israel (azul), Japão (vermelho), China (vermelho), Índia (laranja, verde), Tailândia (azul), Cazaquistão (turquesa), Catar (vinho), Austrália (azul), Nova Zelândia (azul) |
| África | África do Sul (verde, azul), Nigéria (verde), Senegal (verde, amarelo), Camarões (verde, amarelo), Gana (verde, amarelo), Costa do Marfim (laranja, verde), Moçambique (verde, amarelo), Cabo Verde (azul) |

Critérios:

- A cor entra se ocupa pelo menos 12% da bandeira, para dar para ver no celular. A Coreia do Sul sai por isso
  (7% cada cor). Preto e branco nunca são alvo.
- Vermelho só onde é a cor marcante. Nas outras bandeiras ele continua no desenho, mas não é sorteado: os vermelhos
  de bandeira são quase iguais. Chance por rodada: azul 40% (do claro ao marinho), vermelho 22%, amarelo 16%,
  verde 15%, o resto 8%.
- Fora: México e Equador (gradiente no brasão, o pipeline recusa), Espanha e Croácia (150 KB e 75 KB), Paquistão
  (verde quase preto), Arábia Saudita (traz a profissão de fé islâmica, não combina com jogo de beber).

## Escolhas técnicas

- `fontes.json` aceita `variants` (cor e tons) no lugar de `tones`: uma entrada e um download por país. O
  `processar` gera uma figura por cor (`brasil-verde`, `brasil-amarelo`), todas com `name: "Brasil"` e
  `group: "brasil"`. Escudos e marcas não mudam.
- O arquivo do Catar no Commons é esticado pela raiz do SVG (`preserveAspectRatio="none"`). A normalização embute o
  esticamento no desenho; sem isso a bandeira sairia achatada.
- Coleção nova `bandeiras` (`scripts/bandeiras/`, `src/lib/games/paleta/bandeiras/`) e scripts
  `bandeiras:baixar` e `bandeiras:processar`.
- `createFigurasMode` sorteia por `group`; figura sem `group` é o próprio grupo. O máximo de rodadas conta países.
- `PROTOCOL_VERSION` sobe para 3 (2 é do resultado novo do Paleta): página aberta antes da publicação não conhece o modo e quebraria na sala. Sala
  aberta na hora da publicação cai, e a página antiga recebe "O site atualizou. Recarregue a página."
- Testes: país não repete, toda cor pode sair, validação de `variants` e `group`, partida em sala no modo novo.
- `CLAUDE.md` atualizado com a coleção e os scripts.

## Fora do escopo

- Pintar mais de uma cor por rodada.
- Escolher continente ou dificuldade.
- Mudar a prévia do Paleta na home.

## Entrega

Branch própria, sem tocar nas mudanças locais do Chutômetro. Merge e push só quando o usuário pedir.
