import type { Rng } from '#lib/utils/random.ts';
import { createSeededRng } from '#lib/utils/seeded.ts';
import { CODE_VERSION, decodeMatchCode, encodeMatchCode, randomMatchSeed } from './code.ts';
import { hsvToRgb8, scoreColors } from './color.ts';
import { classicMode, DEFAULT_ROUNDS, getMode, getModeByCodeIndex, MIN_ROUNDS } from './modes.ts';
import { adjustsFinished, phaseAt, phaseSequence } from './timeline.ts';
import type {
	CodeError,
	Hsv,
	MatchKind,
	PaletaModeId,
	PaletaModeLogic,
	PaletaRound,
	PaletaScreen,
	PaletaStage,
	Rgb8,
	RoundPhase,
	TimelinePoint
} from './types.ts';

interface PaletaGameOptions {
	/**
	 * Relógio em ms. Padrão: `Date.now()`, que segue andando com o celular dormindo; `performance.now()`
	 * pode parar durante o sono do aparelho e deixar o celular atrasado em relação ao grupo.
	 */
	clock?: () => number;
	/** Sorteio do modo sozinho e da semente de partidas novas. Padrão: `Math.random`. */
	random?: Rng;
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/**
 * Estado de uma partida do Paleta. Cada ação só vale no estado certo e ignora o resto, o que também
 * protege contra toque duplo.
 *
 * Partida com código: a fase é função do tempo desde o "Começar" (`phaseAt`); a página chama
 * `tick()` a cada quadro. Sozinho: contagem e memorização têm tempo; ajuste e resultado esperam o
 * jogador (`lock()`, `next()`).
 */
export class PaletaGame {
	stage = $state<PaletaStage>('home');
	kind = $state<MatchKind>('solo');
	mode = $state.raw<PaletaModeLogic>(classicMode);
	/** Valor do slider de rodadas e total de rodadas da partida. */
	rounds = $state(DEFAULT_ROUNDS);
	code = $state<string | null>(null);
	codeError = $state<CodeError | null>(null);
	guess = $state<Hsv>({ h: 0, s: 0.5, v: 0.5 });
	locked = $state(false);
	guesses = $state<Rgb8[]>([]);
	scores = $state<number[]>([]);
	now = $state(0);
	plan = $state.raw<{ rounds: PaletaRound[]; starts: Hsv[] } | null>(null);

	#clock: () => number;
	#random: Rng;
	#seed = 0;
	/** Instante do "Começar" (partida com código). */
	#startedAt = $state(0);
	/** Rodada a que o palpite atual pertence (−1 antes da primeira). */
	#guessRound = -1;
	// Modo sozinho
	#soloPhase = $state<RoundPhase | 'summary'>('count');
	#soloRound = $state(0);
	#phaseStartedAt = $state(0);

	constructor(options: PaletaGameOptions = {}) {
		this.#clock = options.clock ?? (() => Date.now());
		this.#random = options.random ?? Math.random;
	}

	point = $derived.by((): TimelinePoint | null => {
		if (this.stage !== 'playing') return null;
		if (this.kind === 'code') {
			return phaseAt(this.mode.timings, this.rounds, this.now - this.#startedAt);
		}
		if (this.#soloPhase === 'summary') return { phase: 'summary', round: this.rounds, remainingMs: 0 };
		const ms = this.#durationOf(this.#soloPhase);
		const remainingMs = ms === null ? 0 : clamp(ms - (this.now - this.#phaseStartedAt), 0, ms);
		return { phase: this.#soloPhase, round: this.#soloRound, remainingMs };
	});

	screen = $derived<PaletaScreen>(
		this.stage === 'playing' && this.point ? this.point.phase : (this.stage as Exclude<PaletaStage, 'playing'>)
	);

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

	openSolo() {
		this.#open('setup-solo');
	}

	openCreate() {
		this.#open('setup-code');
	}

	openJoin() {
		this.#open('join');
	}

	back() {
		if (!['setup-solo', 'setup-code', 'created', 'join', 'ready'].includes(this.stage)) return;
		this.#goHome();
	}

	/** Escolhe o modo no setup. As rodadas ficam dentro do máximo do modo novo. */
	setMode(id: PaletaModeId) {
		if (this.stage !== 'setup-solo' && this.stage !== 'setup-code') return;
		this.mode = getMode(id);
		this.rounds = clamp(this.rounds, MIN_ROUNDS, this.mode.maxRounds);
	}

	setRounds(n: number) {
		if (this.stage !== 'setup-solo' && this.stage !== 'setup-code') return;
		this.rounds = clamp(Math.round(n), MIN_ROUNDS, this.mode.maxRounds);
	}

	startSolo() {
		if (this.stage !== 'setup-solo') return;
		this.kind = 'solo';
		this.#resetMatch(this.mode.draw(this.rounds, this.#random));
		this.now = this.#clock();
		this.stage = 'playing';
		this.#startSoloRound(0);
	}

	createMatch() {
		if (this.stage !== 'setup-code') return;
		this.#seed = randomMatchSeed(this.#random);
		this.code = encodeMatchCode({
			version: CODE_VERSION,
			modeIndex: this.mode.codeIndex,
			rounds: this.rounds,
			seed: this.#seed
		});
		this.stage = 'created';
	}

	joinMatch(input: string): boolean {
		if (this.stage !== 'join') return false;
		const result = decodeMatchCode(input);
		if (!result.ok) {
			this.codeError = result.reason;
			return false;
		}
		const mode = getModeByCodeIndex(result.code.modeIndex);
		if (!mode || result.code.rounds > mode.maxRounds) {
			this.codeError = 'invalid';
			return false;
		}
		this.mode = mode;
		this.rounds = result.code.rounds;
		this.#seed = result.code.seed;
		this.code = encodeMatchCode(result.code);
		this.codeError = null;
		this.stage = 'ready';
		return true;
	}

	begin() {
		if (this.stage !== 'created' && this.stage !== 'ready') return;
		this.kind = 'code';
		this.#resetMatch(this.mode.draw(this.rounds, createSeededRng(this.#seed)));
		this.#startedAt = this.#clock();
		this.stage = 'playing';
		this.tick(this.#startedAt);
	}

	tick(now: number = this.#clock()) {
		if (this.stage !== 'playing') return;
		this.now = now;
		if (this.kind === 'code') this.#syncCode();
		else this.#advanceSolo();
	}

	setGuess(c: Hsv) {
		if (this.screen !== 'adjust' || this.locked) return;
		this.guess = c;
	}

	lock() {
		if (this.screen !== 'adjust' || this.locked) return;
		if (this.kind === 'code') {
			this.locked = true;
			return;
		}
		this.#record(this.#soloRound, this.guess);
		this.#enterSolo('result');
	}

	next() {
		if (this.stage !== 'playing' || this.kind !== 'solo' || this.#soloPhase !== 'result') return;
		if (this.#soloRound + 1 >= this.rounds) this.#soloPhase = 'summary';
		else this.#startSoloRound(this.#soloRound + 1);
	}

	playAgain() {
		this.#goHome();
	}

	#open(stage: 'setup-solo' | 'setup-code' | 'join') {
		if (this.stage !== 'home') return;
		this.codeError = null;
		this.stage = stage;
	}

	/** Volta ao início. O modo escolhido fica, para "Jogar de novo" não voltar ao clássico. */
	#goHome() {
		this.stage = 'home';
		this.code = null;
		this.codeError = null;
		this.#resetMatch(null);
	}

	#resetMatch(plan: { rounds: PaletaRound[]; starts: Hsv[] } | null) {
		this.plan = plan;
		this.guesses = [];
		this.scores = [];
		this.locked = false;
		this.#guessRound = -1;
	}

	#durationOf(phase: RoundPhase): number | null {
		return phaseSequence(this.mode.timings, this.kind).find((p) => p.phase === phase)?.ms ?? null;
	}

	#startRound(r: number) {
		const start = this.plan?.starts[r];
		if (start) this.guess = { ...start };
		this.locked = false;
		this.#guessRound = r;
	}

	/** Fecha a rodada `i` com o palpite `hsv`. */
	#record(i: number, hsv: Hsv) {
		const target = this.plan?.rounds[i]?.target;
		if (!target || this.scores.length !== i) return;
		const rgb = hsvToRgb8(hsv);
		this.guesses.push(rgb);
		this.scores.push(scoreColors(target, rgb));
	}

	/** Partida com código: dá nota às rodadas cujo ajuste acabou e entra na rodada do relógio. */
	#syncCode() {
		const point = this.point;
		const plan = this.plan;
		if (!point || !plan) return;
		const finished = adjustsFinished(point, this.rounds);
		while (this.scores.length < finished) {
			const i = this.scores.length;
			const start = plan.starts[i];
			const hsv = i === this.#guessRound ? this.guess : start;
			if (!hsv) break;
			this.#record(i, hsv);
		}
		if (point.phase !== 'summary' && point.round > this.#guessRound) this.#startRound(point.round);
	}

	#startSoloRound(r: number) {
		this.#soloRound = r;
		this.#startRound(r);
		this.#enterSolo('count');
	}

	#enterSolo(phase: RoundPhase | 'summary') {
		this.#soloPhase = phase;
		this.#phaseStartedAt = this.#clock();
	}

	/** Sozinho: passa das fases com tempo (contagem, memorização) quando o tempo acaba. */
	#advanceSolo() {
		const sequence = phaseSequence(this.mode.timings, 'solo');
		for (;;) {
			const index = sequence.findIndex((p) => p.phase === this.#soloPhase);
			const current = sequence[index];
			const following = sequence[index + 1];
			if (!current || current.ms === null || !following) return;
			if (this.now - this.#phaseStartedAt < current.ms) return;
			this.#phaseStartedAt += current.ms;
			this.#soloPhase = following.phase;
		}
	}
}
