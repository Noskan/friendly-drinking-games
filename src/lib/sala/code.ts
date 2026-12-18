// Código de sala: 4 letras sorteadas no celular de quem cria. O servidor só confere se a sala existe;
// não há semente nem verificador, porque o código não carrega dados (diferente do Paleta).
import { randomInt, type Rng } from '#lib/utils/random.ts';

/** 24 letras, sem I e O (confundem com 1 e 0). Mesmo alfabeto do código do Paleta. */
export const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
export const ROOM_CODE_LENGTH = 4;

export function generateRoomCode(rng: Rng = Math.random): string {
	let code = '';
	for (let i = 0; i < ROOM_CODE_LENGTH; i++) code += ROOM_ALPHABET[randomInt(ROOM_ALPHABET.length, rng)];
	return code;
}

/** Aceita minúsculas, espaços e hífens. Devolve o código em maiúsculas, ou null se não for um código válido. */
export function normalizeRoomCode(input: string): string | null {
	const clean = input.toUpperCase().replace(/[\s-]/g, '');
	if (clean.length !== ROOM_CODE_LENGTH) return null;
	return [...clean].every((ch) => ROOM_ALPHABET.includes(ch)) ? clean : null;
}
