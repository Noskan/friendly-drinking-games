// Textos curtos das telas da sala.
import { joinNames } from '#lib/utils/format.ts';

/** Quem ainda não travou: nomes até 3 pessoas; com mais, só a conta (a linha não pode crescer). */
export function missingText(names: readonly string[]): string {
	if (names.length === 0) return '';
	if (names.length > 3) return `Faltam ${names.length} pessoas`;
	return `${names.length === 1 ? 'Falta' : 'Faltam'} ${joinNames(names)}`;
}

export function secondsText(ms: number): string {
	const n = ms / 1000;
	return `${n} ${n === 1 ? 'segundo' : 'segundos'}`;
}
