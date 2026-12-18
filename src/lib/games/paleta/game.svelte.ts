import type { Rng } from '#lib/utils/random.ts';
import { getMode } from './catalog.ts';
import { hsvToRgb8, scoreColors } from './color.ts';
import { DEFAULT_ROUNDS, MIN_ROUNDS } from './modes.ts';
import { phaseSequence } from './timeline.ts';
import type {
	Hsv,
	PaletaModeId,
	PaletaModeLogic,
	PaletaRound,
	PaletaScreen,
	PaletaStage,
	Rgb8,
	RoundPhase
} from './types.ts';

interface PaletaGameOptions {
	/** Relógio em ms. Padrão: `Date.now()`. */
	clock?: () => number;
	/** Sorteio das rodadas. Padrão: `Math.random`. */
	random?: Rng;
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** Onde a partida está. `round` começa em 0; no `summary`, `round` = total e `remainingMs` = 0. */
interface SoloPoint {
	phase: RoundPhase | 'summary';
	round: number;
	remainingMs: number;
}

/**
 * Partida do Paleta jogada sozinho. Contagem e memorização têm tempo; ajuste e resultado esperam o jogador
 * (`lock()`, `next()`). A página chama `tick()` a cada quadro. Cada ação só vale no estado certo e ignora o
 * resto, o que também protege contra toque duplo.
 */
export class PaletaGame {
	stage = $state<PaletaStage>('setup');
	mode = $state.raw<PaletaModeLogic>(getMode('classico'));
	/** Valor do slider de rodadas e total de rodadas da partida. */
	rounds = $state(DEFAULT_ROUNDS);
	guess = $state<Hsv>({ h: 0, s: 0.5, v: 0.5 });
	guesses = $state<Rgb8[]>([]);
	scores = $state<number[]>([]);
	now = $state(0);
	plan = $state.raw<{ rounds: PaletaRound[]; starts: Hsv[] } | null>(null);

	#clock: () => number;
	#random: Rng;
	#phase = $state<RoundPhase | 'summary'>('count');
	#round = $state(0);
	#phaseStartedAt = $state(0);

	constructor(options: PaletaGameOptions = {}) {
		this.#clock = options.clock ?? (() => Date.now());
		this.#random = options.random ?? Math.random;
	}

	point = $derived.by((): SoloPoint | null => {
		if (this.stage !== 'playing') return null;
		if (this.#phase === 'summary') return { phase: 'summary', round: this.rounds, remainingMs: 0 };
		const ms = this.#durationOf(this.#phase);
		const remainingMs = ms === null ? 0 : clamp(ms - (this.now - this.#phaseStartedAt), 0, ms);
		return { phase: this.#phase, round: this.#round, remainingMs };
	});

	screen = $derived<PaletaScreen>(this.stage === 'playing' && this.point ? this.point.phase : 'setup');

	round = $derived(this.point?.round ?? 0);

	/** Duração total da fase atual (para a barra de tempo); `null` nas fases sem tempo. */
	phaseMs = $derived.by(() => {
		const point = this.point;
		if (!point || point.phase === 'summary') return null;
		return this.#durationOf(point.phase);
	});

	remainingMs = $derived(this.phaseMs === null ? null : (this.point?.remainingMs ?? null));

	currentRound = $derived.by((): PaletaRound | null => {
		const point = this.point;
		if (!point || point.phase === 'summary') return null;
		return this.plan?.rounds[point.round] ?? null;
	});

	guessRgb = $derived(hsvToRgb8(this.guess));

	total = $derived(this.scores.reduce((sum, s) => sum + s, 0));

	/** Partida em andamento: sair perde a partida. */
	inMatch = $derived(this.stage === 'playing' && this.point?.phase !== 'summary');

	/** Escolhe o modo no setup. As rodadas ficam dentro do máximo do modo novo. */
	setMode(id: PaletaModeId) {
		if (this.stage !== 'setup') return;
		this.mode = getMode(id);
		this.rounds = clamp(this.rounds, MIN_ROUNDS, this.mode.maxRounds);
	}

	setRounds(n: number) {
		if (this.stage !== 'setup') return;
		this.rounds = clamp(Math.round(n), MIN_ROUNDS, this.mode.maxRounds);
	}

	start() {
		if (this.stage !== 'setup') return;
		this.plan = this.mode.draw(this.rounds, this.#random);
		this.guesses = [];
		this.scores = [];
		this.now = this.#clock();
		this.stage = 'playing';
		this.#startRound(0);
	}

	tick(now: number = this.#clock()) {
		if (this.stage !== 'playing') return;
		this.now = now;
		this.#advance();
	}

	setGuess(c: Hsv) {
		if (this.screen !== 'adjust') return;
		this.guess = c;
	}

	lock() {
		if (this.screen !== 'adjust') return;
		const target = this.plan?.rounds[this.#round]?.target;
		if (!target || this.scores.length !== this.#round) return;
		const rgb = hsvToRgb8(this.guess);
		this.guesses.push(rgb);
		this.scores.push(scoreColors(target, rgb));
		this.#enter('result');
	}

	next() {
		if (this.stage !== 'playing' || this.#phase !== 'result') return;
		if (this.#round + 1 >= this.rounds) this.#phase = 'summary';
		else this.#startRound(this.#round + 1);
	}

	/** Volta à escolha de modo e rodadas. O modo escolhido fica. */
	playAgain() {
		this.stage = 'setup';
		this.plan = null;
		this.guesses = [];
		this.scores = [];
	}

	#durationOf(phase: RoundPhase): number | null {
		return phaseSequence(this.mode.timings).find((p) => p.phase === phase)?.ms ?? null;
	}

	#startRound(r: number) {
		this.#round = r;
		const start = this.plan?.starts[r];
		if (start) this.guess = { ...start };
		this.#enter('count');
	}

	#enter(phase: RoundPhase | 'summary') {
		this.#phase = phase;
		this.#phaseStartedAt = this.#clock();
	}

	/** Passa das fases com tempo (contagem, memorização) quando o tempo acaba. */
	#advance() {
		const sequence = phaseSequence(this.mode.timings);
		for (;;) {
			const index = sequence.findIndex((p) => p.phase === this.#phase);
			const current = sequence[index];
			const following = sequence[index + 1];
			if (!current || current.ms === null || !following) return;
			if (this.now - this.#phaseStartedAt < current.ms) return;
			this.#phaseStartedAt += current.ms;
			this.#phase = following.phase;
		}
	}
}
