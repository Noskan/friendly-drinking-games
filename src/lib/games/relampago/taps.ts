// Entrada das provas: vale clique, toque, espaço ou Enter.

/** Espaço ou Enter recém-apertado (segurar a tecla não conta). */
export function isTapKey(event: KeyboardEvent): boolean {
	return (event.key === ' ' || event.key === 'Enter') && !event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey;
}

/** Toque, botão principal do mouse ou caneta. */
export function isTapPointer(event: PointerEvent): boolean {
	return event.button === 0;
}

/** Hora local (performance.now) que corresponde a `serverAt`, agora que o servidor está em `serverNow`. */
export function localAt(serverAt: number, serverNow: number): number {
	return performance.now() - Math.max(0, serverNow - serverAt);
}

/** Segundos com 2 casas e vírgula, sem o "s": "9,87". */
export function clockText(ms: number): string {
	return (Math.max(0, ms) / 1000).toFixed(2).replace('.', ',');
}
