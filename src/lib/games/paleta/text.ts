// Textos curtos das telas da sala.
import { joinNames } from '#lib/utils/format.ts';
import type { PaletaSalaSettings } from './types.ts';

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

/** Nota ou total em pt-BR: 3412 → "3.412". */
export const formatPoints = (n: number): string => n.toLocaleString('pt-BR');

/** As escolhas do anfitrião numa linha, para quem espera. `memorizes`: o modo tem memorização. */
export function settingsText(
	settings: PaletaSalaSettings,
	{ memorizes, hostName }: { memorizes: boolean; hostName: string }
): string {
	return [
		`${settings.rounds} rodadas`,
		...(memorizes ? [`memorizar ${settings.showMs / 1000}s`] : []),
		`pintar ${settings.adjustMs / 1000}s`,
		settings.manual ? `${hostName} passa as rodadas` : `revisão ${settings.resultMs / 1000}s`
	].join(' · ');
}
