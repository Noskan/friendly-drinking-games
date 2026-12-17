// Código da partida: 6 letras que levam versão, modo, rodadas e semente. Todo mundo com o mesmo
// código sorteia as mesmas cores. O formato é contrato de versão: mudar qualquer coisa que altere o
// sorteio (gerador, faixas, ordem de chamadas do rng, este formato) exige subir CODE_VERSION.
import { randomInt, type Rng } from '#lib/utils/random.ts';
import type { DecodeResult, MatchCode } from './types.ts';

/** 24 letras, sem I e O (confundem com 1 e 0). */
export const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
export const CODE_LENGTH = 6;
export const CODE_VERSION = 0;

const BASE = CODE_ALPHABET.length;
const PAYLOAD_DIGITS = CODE_LENGTH - 1;
const VERSIONS = 4;
const MODES = 8;
const ROUND_OPTIONS = 8;
const MIN_CODE_ROUNDS = 3;
/** Sementes que cabem em 5 letras: 24⁵ / (4 versões × 8 modos × 8 rodadas). */
export const SEED_COUNT = BASE ** PAYLOAD_DIGITS / (VERSIONS * MODES * ROUND_OPTIONS);
/** Primo: o verificador pega toda troca de uma letra, menos A↔Z. */
const CHECK_MOD = 23;

function inRange(value: number, min: number, maxExclusive: number): boolean {
	return Number.isInteger(value) && value >= min && value < maxExclusive;
}

function checkDigit(digits: readonly number[]): number {
	return digits.reduce((sum, digit, i) => sum + (i + 1) * digit, 0) % CHECK_MOD;
}

export function encodeMatchCode({ version, modeIndex, rounds, seed }: MatchCode): string {
	if (
		!inRange(version, 0, VERSIONS) ||
		!inRange(modeIndex, 0, MODES) ||
		!inRange(rounds - MIN_CODE_ROUNDS, 0, ROUND_OPTIONS) ||
		!inRange(seed, 0, SEED_COUNT)
	) {
		throw new Error(`Paleta: código fora da faixa (${JSON.stringify({ version, modeIndex, rounds, seed })}).`);
	}
	let payload = ((seed * ROUND_OPTIONS + (rounds - MIN_CODE_ROUNDS)) * MODES + modeIndex) * VERSIONS + version;
	const digits: number[] = [];
	for (let i = 0; i < PAYLOAD_DIGITS; i++) {
		digits.unshift(payload % BASE);
		payload = Math.floor(payload / BASE);
	}
	digits.push(checkDigit(digits));
	return digits.map((d) => CODE_ALPHABET[d]).join('');
}

/** Aceita minúsculas, espaços e hífens. Não confere se o modo existe: isso é com quem chama. */
export function decodeMatchCode(input: string): DecodeResult {
	const clean = input.toUpperCase().replace(/[\s-]/g, '');
	if (clean.length !== CODE_LENGTH) return { ok: false, reason: 'invalid' };
	const digits = [...clean].map((ch) => CODE_ALPHABET.indexOf(ch));
	if (digits.some((d) => d < 0)) return { ok: false, reason: 'invalid' };
	const payloadDigits = digits.slice(0, PAYLOAD_DIGITS);
	if (checkDigit(payloadDigits) !== digits[PAYLOAD_DIGITS]) return { ok: false, reason: 'invalid' };

	let payload = payloadDigits.reduce((acc, d) => acc * BASE + d, 0);
	const version = payload % VERSIONS;
	payload = Math.floor(payload / VERSIONS);
	const modeIndex = payload % MODES;
	payload = Math.floor(payload / MODES);
	const rounds = (payload % ROUND_OPTIONS) + MIN_CODE_ROUNDS;
	const seed = Math.floor(payload / ROUND_OPTIONS);
	if (version !== CODE_VERSION) return { ok: false, reason: 'version' };
	return { ok: true, code: { version, modeIndex, rounds, seed } };
}

export function randomMatchSeed(rng: Rng = Math.random): number {
	return randomInt(SEED_COUNT, rng);
}
