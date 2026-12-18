// Roteiro de uma cena em loop (prévias da home): em que estado a cena está a cada instante.
// Funções puras, testadas direto no Node (tests/previews/).

/** A partir de `at` ms (contados do começo da volta), a cena fica em `state`. */
export interface Cue<S> {
	readonly at: number;
	readonly state: S;
}

/** Cena em loop de `cycle` ms; `final` é o quadro parado (o resultado). */
export interface Script<S> {
	readonly cycle: number;
	readonly cues: readonly Cue<S>[];
	readonly final: S;
}

/**
 * Valida e devolve o roteiro. Lança se não houver cues, se o primeiro não começar em 0, se os `at` não
 * forem estritamente crescentes ou se algum passar do fim da volta.
 */
export function defineScript<S>(script: Script<S>): Script<S> {
	const { cycle, cues } = script;
	if (!(cycle > 0)) throw new Error(`Roteiro: volta precisa ser positiva (${cycle}).`);
	if (cues[0]?.at !== 0) throw new Error('Roteiro: o primeiro cue precisa começar em 0.');
	for (let i = 1; i < cues.length; i++) {
		const at = cues[i]!.at;
		if (at <= cues[i - 1]!.at) throw new Error(`Roteiro: cues fora de ordem em ${at}ms.`);
		if (at >= cycle) throw new Error(`Roteiro: cue em ${at}ms passa da volta de ${cycle}ms.`);
	}
	return script;
}

/** Estado no instante `elapsed` (ms desde o play). Dá a volta a cada `cycle`; negativo também. */
export function stateAt<S>(script: Script<S>, elapsed: number): S {
	const t = ((elapsed % script.cycle) + script.cycle) % script.cycle;
	let state = script.cues[0]!.state;
	for (const cue of script.cues) {
		if (cue.at > t) break;
		state = cue.state;
	}
	return state;
}
