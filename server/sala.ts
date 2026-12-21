// Durable Object de uma sala (uma instância por código). Fino de propósito: guarda o estado, chama as
// regras puras de #lib/sala/room.ts, persiste e manda a cada conexão o snapshot filtrado para ela.
// Nada de setTimeout/setInterval: impediriam a hibernação. A limpeza usa o alarme.
import { Server, type Connection, type ConnectionContext, type WSMessage } from 'partyserver';
import {
	PROTOCOL_VERSION,
	isRoomGameId,
	parseClientMessage,
	type RoomErrorCode,
	type ServerMessage
} from '#lib/sala/protocol.ts';
import {
	createRoom,
	parseRoom,
	reduceRoom,
	roomSnapshot,
	serializeRoom,
	syncPresence,
	type RoomEvent,
	type RoomState
} from '#lib/sala/room.ts';
import { MODULES } from './modules.ts';

const STORAGE_KEY = 'room';
/** Sala sem atividade por esse tempo é apagada. */
const IDLE_MS = 12 * 60 * 60 * 1000;
/** Código de fechamento das conexões que o servidor encerra (erro terminal já enviado antes). */
const CLOSE_CODE = 4000;

interface ConnState {
	/** Conexão substituída por outra mais nova do mesmo aparelho: fechar não conta como desconectar. */
	replaced?: boolean;
}

export class Sala extends Server<Env> {
	static override options = { hibernate: true };

	#room: RoomState | null = null;

	override async onStart() {
		const saved = parseRoom(await this.ctx.storage.get<string>(STORAGE_KEY));
		if (!saved) {
			this.#room = null;
			return;
		}
		// Depois de um deploy ou reinício as conexões caíram sem onClose: a presença salva estaria velha.
		const live = new Set<string>();
		for (const conn of this.getConnections()) if (conn.readyState === WebSocket.OPEN) live.add(conn.id);
		this.#room = syncPresence(saved, live);
		if (this.#room !== saved) await this.ctx.storage.put(STORAGE_KEY, serializeRoom(this.#room));
	}

	override async onConnect(conn: Connection, { request }: ConnectionContext) {
		const url = new URL(request.url);
		if (url.searchParams.get('v') !== String(PROTOCOL_VERSION)) return this.#reject(conn, 'version');
		const create = url.searchParams.get('create');
		if (!this.#room) {
			if (!isRoomGameId(create)) return this.#reject(conn, 'not-found');
			this.#room = createRoom(this.name, MODULES[create], conn.id, Date.now());
		} else if (create !== null) {
			return this.#reject(conn, 'taken');
		}
		// O mesmo aparelho em duas abas: vale a conexão mais nova.
		for (const other of this.getConnections<ConnState>()) {
			if (other.id === conn.id && other !== conn) {
				other.setState({ replaced: true });
				this.#end(other, 'replaced');
			}
		}
		await this.#apply({ type: 'connect', clientId: conn.id });
	}

	override async onMessage(conn: Connection, message: WSMessage) {
		if (typeof message !== 'string') return;
		const msg = parseClientMessage(message);
		if (!msg) return this.#send(conn, { t: 'error', code: 'invalid' });
		await this.#apply({ type: 'message', clientId: conn.id, msg }, conn);
	}

	override async onClose(conn: Connection) {
		if (!this.#room || (conn.state as ConnState | null)?.replaced) return;
		for (const other of this.getConnections()) {
			if (other.id === conn.id && other !== conn && other.readyState === WebSocket.OPEN) return;
		}
		await this.#apply({ type: 'disconnect', clientId: conn.id });
	}

	override async onAlarm() {
		const room = this.#room;
		if (!room) return;
		if (Date.now() - room.lastActivity < IDLE_MS) {
			await this.ctx.storage.setAlarm(room.lastActivity + IDLE_MS);
			return;
		}
		for (const conn of this.getConnections()) conn.close(CLOSE_CODE, 'expired');
		this.#room = null;
		await this.ctx.storage.deleteAll();
	}

	async #apply(event: RoomEvent, from?: Connection) {
		const room = this.#room;
		if (!room) return;
		const result = reduceRoom(room, event, MODULES, { rng: Math.random, now: Date.now() });
		this.#room = result.state;
		await this.ctx.storage.put(STORAGE_KEY, serializeRoom(result.state));
		await this.ctx.storage.setAlarm(result.state.lastActivity + IDLE_MS);

		if (result.error && from) this.#send(from, { t: 'error', code: result.error });
		for (const conn of this.getConnections<ConnState>()) {
			if (result.kicked.includes(conn.id)) this.#end(conn, 'removed');
			else if (result.replaced.includes(conn.id)) this.#end(conn, 'replaced');
		}
		const activeModule = MODULES[result.state.gameId];
		const now = Date.now();
		for (const conn of this.getConnections()) {
			if (conn.readyState !== WebSocket.OPEN) continue;
			this.#send(conn, { t: 'state', state: roomSnapshot(result.state, conn.id, activeModule, now) });
		}
	}

	#send(conn: Connection, message: ServerMessage) {
		try {
			conn.send(JSON.stringify(message));
		} catch {
			// Conexão já fechando: o snapshot chega na reconexão.
		}
	}

	/** Manda um erro terminal e fecha. */
	#end(conn: Connection, code: RoomErrorCode) {
		this.#send(conn, { t: 'error', code });
		conn.close(CLOSE_CODE, code);
	}

	#reject(conn: Connection, code: RoomErrorCode) {
		this.#end(conn, code);
	}
}
