// Acesso tolerante ao localStorage/sessionStorage: modo privado, bloqueio de dados do site ou cota
// cheia nunca quebram a página; o dado só deixa de ser salvo.

/** O mínimo de Storage que os jogos usam. */
export type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/**
 * Como chegar no storage. É uma função porque o próprio acesso a `window.localStorage`
 * lança SecurityError quando o navegador bloqueia dados do site: chamamos dentro do try.
 */
export type StorageGetter = () => KeyValueStorage | undefined;

/** Lê uma chave. Sem storage ou com erro (modo privado, bloqueio), devolve null. */
export function readItem(getStorage: StorageGetter, key: string): string | null {
	try {
		return getStorage()?.getItem(key) ?? null;
	} catch {
		return null;
	}
}

/** Grava uma chave. Se o navegador recusar (cota, modo privado), segue só em memória. */
export function writeItem(getStorage: StorageGetter, key: string, value: string): void {
	try {
		getStorage()?.setItem(key, value);
	} catch {
		// Sem onde salvar: vale só até o próximo reload.
	}
}

export function removeItem(getStorage: StorageGetter, key: string): void {
	try {
		getStorage()?.removeItem(key);
	} catch {
		// Nada a fazer.
	}
}
