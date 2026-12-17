# Pipeline de escudos (Paleta, modo Escudos)

## Por quê

O Paleta (recriar uma cor com barras, nota pela distância CIEDE2000) vai ter modos. O clássico está sendo feito em outra sessão. O modo Escudos mostra o escudo de um time com a cor principal vazada; o jogador preenche de cabeça e a nota é a mesma do clássico.

Este trabalho entrega só os assets do modo: SVGs prontos para pintar e os metadados de cada escudo. O modo dentro do jogo fica para quando o Paleta clássico existir.

## Objetivos

- SVGs de escudos de times brasileiros em que a região da cor-alvo usa `fill="currentColor"` (e `stroke`, quando houver). O jogo põe o SVG inline e pinta com `color`.
- Metadados por escudo: `id`, `name`, `target` (hex do gabarito), fonte (arquivo e URL no Commons), licença e autor.
- Reprodutível: escudo novo é uma entrada em `fontes.json` e rodar os scripts.
- Folha de conferência visual para pegar recorte errado no olho.

## Não-objetivos

- Modo no jogo (rota, UI, nota, sorteio).
- Pesquisar manual de marca dos clubes. O gabarito é a cor do SVG; `target` pode ser sobrescrito à mão por clube.
- Atualizar a lista sozinho a cada temporada.

## Anti-objetivos

- Recorte errado silencioso: sobrar pedaço da cor-alvo ou sumir outra cor.
- Gabarito diferente da cor que aparece na revelação.
- Misturar commits com a sessão do Paleta na `main`.

## Restrições

- Trabalho no worktree `.claude/worktrees/paleta-escudos`, branch `worktree-paleta-escudos`. Nada vai para a `main` sem o usuário pedir.
- Node 24 (`.nvmrc`); scripts em `.ts` rodam direto no Node (type stripping), sem `tsx`. Só sintaxe apagável (sem `enum`, sem parameter properties).
- Única dependência nova: `svgo` (devDependency).
- Requisições ao Commons com User-Agent genérico, sem dado do usuário ou do projeto.
- Escudos são marcas registradas dos clubes. O usuário decidiu usar escudos reais. Cada arquivo guarda fonte e licença.

## Abordagens

- **A. Script + lista curada de arquivos do Commons (escolhida).** `fontes.json` aponta o arquivo exato de cada clube; o script baixa pela API do Commons (que já traz licença e autor), normaliza, troca a cor-alvo e gera a folha. Custo: achar o arquivo certo de cada clube uma vez.
- B. Busca automática no Commons pelo nome do clube. Descartada: pega versão antiga ou variante sem avisar.
- C. Editar os SVGs à mão, script só valida. Descartada: não repete e não registra licença.

## Desenho

### Arquivos

```
scripts/escudos/
  fontes.json          # entrada curada (versionada)
  baixar.ts            # Commons -> originais/
  processar.ts         # originais/ -> src/lib/games/paleta/escudos/ + conferencia.html
  originais/<id>.svg   # como veio do Commons (versionado)
  originais/meta.json  # url, licença, autor, sha1, timestamp da revisão (versionado)
  conferencia.html     # gerado, no .gitignore
src/lib/games/paleta/escudos/
  <id>.svg             # pronto: região-alvo em currentColor
  escudos.json         # metadados que o jogo lê
  escudos.ts           # tipo Escudo + validateEscudos (throw quebra o build quando importado)
```

`package.json` ganha `escudos:baixar` e `escudos:processar`.

### `fontes.json`

Chaves em inglês, como no resto do código (ex.: `se-passou/data.json`):

```json
{
	"id": "internacional",
	"name": "Internacional",
	"file": "File:Escudo do Sport Club Internacional.svg",
	"tones": ["#e30613"],
	"target": "#e30613"
}
```

- `tones`: hexes do SVG normalizado que viram `currentColor`. Vazio até a curadoria.
- `target`: gabarito; padrão `tones[0]`.
- `excluded`: texto com o motivo, para clube avaliado e deixado de fora (ex.: só preto e branco).

### `baixar.ts`

Para cada fonte sem original, consulta `action=query&prop=imageinfo&iiprop=url|sha1|timestamp|extmetadata`, baixa o SVG e grava licença (`LicenseShortName`), autor e URL em `meta.json`. Não baixa de novo o que já existe.

### `processar.ts`

1. SVGO: estilos e classes viram atributos, cores viram hex minúsculo, sai metadado de editor.
2. Rejeita o escudo (erro com o motivo) se tiver gradiente, `pattern`, `filter`, `mask`, `<image>` ou paint `url(...)`.
3. Lista as cores de `fill` e `stroke` e agrupa tons quase iguais (ΔE2000 pequeno, a mesma régua da nota do jogo) para a curadoria.
4. Com `tones` preenchido: troca todas as ocorrências por `currentColor`. Valida que sobrou pelo menos um `currentColor` e nenhuma ocorrência de `tones`.
5. Grava o SVG pronto e `escudos.json`.
6. Gera `conferencia.html`: por escudo, o original, a versão com a região-alvo em magenta e as cores com hex e área. A área é calculada na própria página via canvas, sem dependência.

### Regra da cor-alvo

- Candidatas: cores cromáticas (preto, branco e cinzas não contam).
- Alvo: o grupo cromático de maior área.
- Clube sem cromática relevante fica `excluded`.
- A curadoria é feita pelo Claude olhando a folha renderizada (Chrome headless) e aprovada pelo usuário.

### Lista inicial

Os 20 clubes da Série A 2026 (decisão do usuário): Athletico-PR, Atlético-MG, Bahia, Botafogo, Bragantino, Chapecoense, Corinthians, Coritiba, Cruzeiro, Flamengo, Fluminense, Grêmio, Internacional, Mirassol, Palmeiras, Remo, Santos, São Paulo, Vasco, Vitória. Fica de fora quem não tiver SVG chapado no Commons ou não tiver cor cromática relevante.

## Pronto quando

- `escudos:baixar` e `escudos:processar` rodam sem erro.
- Folha conferida pelo Claude e aprovada pelo usuário.
- `npm run check` e `npm run build` passam.
- Commits só no branch `worktree-paleta-escudos`.

## Fica com o implementador

Limiar de croma e de distância para agrupar tons, opções exatas do SVGO, layout da folha, mensagens de erro.
