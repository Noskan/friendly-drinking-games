// Quem é este celular nas salas: um id aleatório (a identidade na sala; reload e reconexão voltam
// para o mesmo lugar) e o nome que a pessoa usa. Os dois ficam no localStorage.
import { MAX_NAME_LENGTH } from './protocol.ts';
import { readItem, writeItem, type StorageGetter } from '#lib/utils/storage.ts';

export const CLIENT_ID_KEY = 'rodada:cliente';
export const NAME_KEY = 'rodada:nome';

/**
 * 128 bits em hexadecimal. Usa getRandomValues e não randomUUID: este só existe em contexto seguro
 * (https), e no teste com celulares na rede de casa o site roda em http.
 */
export function randomId(): string {
	const bytes = crypto.getRandomValues(new Uint8Array(16));
	return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Id salvo, ou um novo (que já fica salvo). Sem storage, um id novo a cada chamada. */
export function loadClientId(storage: StorageGetter, makeId: () => string = randomId): string {
	const saved = readItem(storage, CLIENT_ID_KEY);
	if (saved) return saved;
	const id = makeId();
	writeItem(storage, CLIENT_ID_KEY, id);
	return id;
}

const cleanName = (name: string) => name.trim().slice(0, MAX_NAME_LENGTH).trim();

export function loadName(storage: StorageGetter): string {
	return cleanName(readItem(storage, NAME_KEY) ?? '');
}

export function saveName(storage: StorageGetter, name: string): void {
	writeItem(storage, NAME_KEY, cleanName(name));
}
