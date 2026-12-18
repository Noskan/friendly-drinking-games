/** Linha do placar final, usada por qualquer jogo. */
export interface ScoreEntry {
	name: string;
	score: number;
}

/** Linha do placar já ordenada, com posição (empates dividem a mesma posição). */
export interface RankedEntry extends ScoreEntry {
	rank: number;
}

/** Cores de destaque do tema. Cada uma é um token de mesmo nome em app.css (`--pink`, ...). */
export type AccentColor = 'pink' | 'yellow' | 'blue' | 'teal' | 'orange';

/** Cores extras, só para superfícies (Card/Chip): não são cor de jogo nem de botão. */
export type ExtraColor = 'lime' | 'tan' | 'cyan' | 'lilac';

/** Fundo de Card/Chip: uma cor de destaque, uma cor extra ou branco. */
export type SurfaceColor = AccentColor | ExtraColor | 'white';

/** Cores do Button. Laranja fica de fora: no tema ele significa erro. */
export type ButtonVariant = 'pink' | 'yellow' | 'blue' | 'teal' | 'white';

/** Props de toda prévia da home (`src/lib/games/<id>/Preview.svelte`). */
export interface PreviewProps {
	/** Cena rodando em loop; falso = quadro final parado. */
	playing: boolean;
}
