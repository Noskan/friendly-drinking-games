// Relógio do Paleta. Na partida com código a fase é função pura do tempo desde o "Começar": um
// celular que perde alguns segundos (tela apagou, aba em segundo plano) cai de volta na fase certa,
// junto com o grupo, em vez de acumular atraso como um cronômetro por fase.
import type { MatchKind, ModeTimings, RoundPhase, TimelinePoint } from './types.ts';

/** Fases de uma rodada com a duração de cada uma (`null` = espera o jogador). */
export function phaseSequence(t: ModeTimings, kind: MatchKind): { phase: RoundPhase; ms: number | null }[] {
	const sequence: { phase: RoundPhase; ms: number | null }[] = [{ phase: 'count', ms: t.countMs }];
	if (t.showMs > 0) sequence.push({ phase: 'show', ms: t.showMs });
	sequence.push({ phase: 'adjust', ms: t.adjustMs[kind] }, { phase: 'result', ms: t.resultMs[kind] });
	return sequence;
}

/** Fase da partida com código (tudo com tempo) depois de `elapsedMs` desde o "Começar". */
export function phaseAt(t: ModeTimings, rounds: number, elapsedMs: number): TimelinePoint {
	const sequence = phaseSequence(t, 'code').map((p) => ({ phase: p.phase, ms: p.ms ?? 0 }));
	const roundMs = sequence.reduce((sum, p) => sum + p.ms, 0);
	const elapsed = Math.max(0, elapsedMs);
	const round = Math.floor(elapsed / roundMs);
	if (round >= rounds) return { phase: 'summary', round: rounds, remainingMs: 0 };

	let offset = elapsed - round * roundMs;
	for (const { phase, ms } of sequence) {
		if (offset < ms) return { phase, round, remainingMs: ms - offset };
		offset -= ms;
	}
	// Inalcançável: offset < roundMs, que é a soma das fases.
	throw new Error('Paleta: relógio fora da rodada.');
}

/** Quantas rodadas já passaram do ajuste (e por isso já têm que ter nota). */
export function adjustsFinished(point: TimelinePoint, rounds: number): number {
	if (point.phase === 'summary') return rounds;
	return point.phase === 'result' ? point.round + 1 : point.round;
}

/** Segundos com uma casa, arredondados para cima, com vírgula: 9900 → "9,9". Sem o "s". */
export function formatSeconds(ms: number): string {
	return (Math.ceil(ms / 100) / 10).toFixed(1).replace('.', ',');
}

/** Texto da contagem: "Prepare-se" no primeiro segundo, depois "3", "2", "1". */
export function countdownLabel(remainingMs: number): string {
	if (remainingMs > 3000) return 'Prepare-se';
	return String(Math.max(1, Math.ceil(remainingMs / 1000)));
}
