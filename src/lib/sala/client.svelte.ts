// Conexão de uma página com uma sala do servidor. O estado chega inteiro a cada mudança (snapshot já
// filtrado para este celular), então a página só lê `snapshot` e manda mensagens com `send`.
import PartySocket from 'partysocket';
import { SALA_HOST } from '$app/env/public';
import { addClockSample, clockOffset, type ClockSample } from './clock.ts';
import {
	PROTOCOL_VERSION,
	ROOM_PARTY,
	TERMINAL_ERRORS,
	type ClientMessage,
	type MemberView,
	type RoomErrorCode,
	type RoomGameId,
	type RoomSnapshot,
	type ServerMessage
} from './protocol.ts';

export type SalaStatus = 'connecting' | 'open' | 'reconnecting' | 'closed';

export interface SalaClientOptions {
	code: string;
	clientId: string;
	/** Criar a sala com este jogo (só quem cria manda). */
	create?: RoomGameId;
	/** Chamado a cada conexão aberta (inclusive reconexões): bom lugar para mandar o `join`. */
	onopen?: () => void;
	/** Chamado a cada erro do servidor, depois de `error` atualizado (e da conexão fechada, se terminal). */
	onerror?: (code: RoomErrorCode) => void;
}

/** Endereço do servidor: o do build, ou o wrangler dev na mesma máquina que serve a página. */
export function salaHost(): string {
	return SALA_HOST || `${location.hostname}:8787`;
}

function parseServerMessage(raw: unknown): ServerMessage | null {
	if (typeof raw !== 'string') return null;
	try {
		const data = JSON.parse(raw) as ServerMessage;
		return data && (data.t === 'state' || data.t === 'error') ? data : null;
	} catch {
		return null;
	}
}

export class SalaClient<View = unknown> {
	status = $state<SalaStatus>('connecting');
	snapshot = $state.raw<RoomSnapshot<View> | null>(null);
	/** Último erro recebido. Os terminais fecham a conexão; a página limpa com `clearError()`. */
	error = $state<RoomErrorCode | null>(null);

	me: MemberView | null = $derived(this.snapshot?.members.find((m) => m.id === this.snapshot?.me) ?? null);
	isHost = $derived(this.snapshot !== null && this.snapshot.me !== null && this.snapshot.me === this.snapshot.hostId);
	game = $derived(this.snapshot?.game ?? null);
	host: MemberView | null = $derived(this.snapshot?.members.find((m) => m.id === this.snapshot?.hostId) ?? null);

	readonly code: string;
	#socket: PartySocket;
	#onopen?: () => void;
	#onerror?: (code: RoomErrorCode) => void;
	/** Só a primeira conexão cria: numa reconexão a sala já existe e `create` daria `taken`. */
	#create: RoomGameId | undefined;
	/** Medidas da diferença entre o relógio do servidor e o deste celular. */
	#clock: ClockSample[] = [];

	constructor(options: SalaClientOptions) {
		this.code = options.code;
		this.#onopen = options.onopen;
		this.#onerror = options.onerror;
		this.#create = options.create;
		this.#socket = new PartySocket({
			host: salaHost(),
			protocol: location.protocol === 'https:' ? 'wss' : 'ws',
			party: ROOM_PARTY,
			room: options.code,
			id: options.clientId,
			query: () => ({ v: String(PROTOCOL_VERSION), ...(this.#create ? { create: this.#create } : {}) })
		});
		this.#socket.addEventListener('open', () => {
			this.#create = undefined;
			this.status = 'open';
			this.#onopen?.();
		});
		this.#socket.addEventListener('close', () => {
			if (this.status !== 'closed') this.status = 'reconnecting';
		});
		this.#socket.addEventListener('message', (event) => this.#receive(event.data));
	}

	#receive(raw: unknown) {
		const msg = parseServerMessage(raw);
		if (!msg) return;
		if (msg.t === 'state') {
			const at = Date.now();
			if (typeof msg.state.now === 'number') {
				this.#clock = addClockSample(this.#clock, { at, offset: msg.state.now - at });
			}
			this.snapshot = msg.state as RoomSnapshot<View>;
			return;
		}
		this.error = msg.code;
		if (TERMINAL_ERRORS.has(msg.code)) this.close();
		this.#onerror?.(msg.code);
	}

	/**
	 * Manda só com a conexão aberta e diz se mandou. Sem fila: uma ação guardada enquanto o celular
	 * estava sem conexão chegaria depois, quando a tela dos outros já mudou.
	 */
	send(msg: ClientMessage): boolean {
		if (this.status !== 'open') return false;
		this.#socket.send(JSON.stringify(msg));
		return true;
	}

	/** Hora do servidor agora (ms), pelo relógio deste celular acertado. Sem medida ainda, a hora do celular. */
	serverNow(): number {
		return Date.now() + clockOffset(this.#clock);
	}

	clearError() {
		this.error = null;
	}

	/** Fecha de vez (sem reconectar). */
	close() {
		this.status = 'closed';
		this.#socket.close();
	}
}
