// Acerto do relógio do celular pela hora do servidor. Cada snapshot traz a hora do servidor no envio; a
// diferença medida na chegada é menor que a real pelo atraso da rede, então vale a maior amostra recente
// (a que chegou mais rápido). Puro: roda no `node --test`.

/** Uma medida: `at` é a hora do celular na chegada; `offset`, hora do servidor menos a do celular. */
export interface ClockSample {
	at: number;
	offset: number;
}

/** Amostras mais velhas que isso saem (o relógio do celular pode ter sido acertado no meio). */
export const CLOCK_WINDOW_MS = 30_000;
const MAX_SAMPLES = 20;

export function addClockSample(
	samples: readonly ClockSample[],
	sample: ClockSample,
	windowMs: number = CLOCK_WINDOW_MS
): ClockSample[] {
	const recent = samples.filter((s) => s.at >= sample.at - windowMs);
	return [...recent, sample].slice(-MAX_SAMPLES);
}

/** Diferença a somar à hora do celular para ter a do servidor. Sem amostras, 0. */
export function clockOffset(samples: readonly ClockSample[]): number {
	if (samples.length === 0) return 0;
	return Math.max(...samples.map((s) => s.offset));
}
