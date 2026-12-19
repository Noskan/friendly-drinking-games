// Teste de ponta a ponta do servidor de salas: dois "celulares" criam uma sala, jogam uma rodada do
// Chutômetro e conferem os erros principais. Precisa do servidor rodando (npm run server:dev).
// Uso: npm run server:smoke [-- wss://rodada-salas.lucascbernardoni.workers.dev]
import { generateRoomCode } from '#lib/sala/code.ts';
import { PROTOCOL_VERSION, type ClientMessage, type RoomSnapshot, type ServerMessage } from '#lib/sala/protocol.ts';

const BASE = process.argv[2] ?? 'ws://localhost:8787';
const TIMEOUT_MS = 8000;

interface GameView {
	phase: string;
	turn: number;
	result: { entries: unknown[] } | null;
}

const game = (state: RoomSnapshot) => state.game as GameView | null;
const uid = (label: string) => `smoke-${label}-${Math.random().toString(36).slice(2, 10)}`;

class Phone {
	readonly messages: ServerMessage[] = [];
	#cursor = 0;
	#wake: (() => void) | null = null;

	readonly ws: WebSocket;

	private constructor(ws: WebSocket) {
		this.ws = ws;
		ws.addEventListener('message', (event) => {
			this.messages.push(JSON.parse(String(event.data)) as ServerMessage);
			this.#wake?.();
		});
	}

	static open(code: string, id: string, query: Record<string, string> = {}): Promise<Phone> {
		const params = new URLSearchParams({ _pk: id, v: String(PROTOCOL_VERSION), ...query });
		const ws = new WebSocket(`${BASE}/parties/sala/${code}?${params}`);
		const phone = new Phone(ws);
		return new Promise((resolve, reject) => {
			ws.addEventListener('open', () => resolve(phone), { once: true });
			ws.addEventListener('error', () => reject(new Error(`não conectou em ${code}`)), { once: true });
		});
	}

	send(msg: ClientMessage) {
		this.ws.send(JSON.stringify(msg));
	}

	/** Espera a próxima mensagem (desde a última encontrada) que satisfaz `match`. */
	async waitFor(label: string, match: (msg: ServerMessage) => boolean): Promise<ServerMessage> {
		const deadline = Date.now() + TIMEOUT_MS;
		for (;;) {
			const index = this.messages.findIndex((msg, i) => i >= this.#cursor && match(msg));
			if (index >= 0) {
				this.#cursor = index + 1;
				return this.messages[index] as ServerMessage;
			}
			const left = deadline - Date.now();
			if (left <= 0) throw new Error(`tempo esgotado esperando: ${label}`);
			await new Promise<void>((resolve) => {
				const timer = setTimeout(resolve, left);
				this.#wake = () => {
					clearTimeout(timer);
					resolve();
				};
			});
		}
	}

	state(label: string, match: (state: RoomSnapshot) => boolean) {
		return this.waitFor(label, (msg) => msg.t === 'state' && match(msg.state));
	}

	error(code: string) {
		return this.waitFor(`erro ${code}`, (msg) => msg.t === 'error' && msg.code === code);
	}

	close() {
		this.ws.close();
	}
}

function ok(step: string) {
	console.log(`ok  ${step}`);
}

async function main() {
	console.log(`servidor: ${BASE}`);
	const code = generateRoomCode();
	const idA = uid('a');
	const idB = uid('b');

	const ana = await Phone.open(code, idA, { create: 'chutometro' });
	ana.send({ t: 'join', name: 'Ana', reclaim: false });
	ana.send({ t: 'carry', carry: { used: [], cycle: [] } });
	const anaState = await ana.state('Ana na sala', (s) => s.me !== null && s.hostId === s.me);
	if (anaState.t !== 'state') throw new Error('estado esperado');
	if (JSON.stringify(anaState.state).includes(idA)) throw new Error('clientId vazou no snapshot');
	ok(`criou a sala ${code} e entrou como anfitriã`);

	const beto = await Phone.open(code, idB);
	beto.send({ t: 'join', name: 'Beto', reclaim: false });
	await beto.state('Beto na sala', (s) => s.me !== null && s.members.length === 2);
	ok('segunda pessoa entrou');

	const beto2 = await Phone.open(code, idB);
	await beto.error('replaced');
	await beto2.state('Beto de novo', (s) => s.me !== null && s.members.length === 2);
	ok('mesmo aparelho em outra aba: a conexão antiga recebe replaced');

	ana.send({ t: 'start' });
	const started = await ana.state('partida começou', (s) => s.stage === 'playing' && game(s)?.phase === 'guessing');
	const turn = started.t === 'state' ? (game(started.state)?.turn ?? 0) : 0;
	ok('partida começou');

	beto2.send({ t: 'game', action: { type: 'guess', value: 9, turn: turn - 1 } });
	await beto2.error('invalid');
	ok('chute com turn velho é recusado');
	ana.send({ t: 'game', action: { type: 'guess', value: 1, turn } });
	beto2.send({ t: 'game', action: { type: 'guess', value: 2, turn } });
	await ana.state('revelou', (s) => game(s)?.phase === 'revealed' && game(s)?.result?.entries.length === 2);
	ok('os dois chutaram e a rodada revelou sozinha');

	const idC = uid('c');
	let carla = await Phone.open(code, idC);
	carla.send({ t: 'join', name: 'Carla', reclaim: false });
	const carlaState = await ana.state('Carla esperando', (s) => s.members.some((m) => m.name === 'Carla'));
	const carlaSeat = carlaState.t === 'state' ? carlaState.state.members.find((m) => m.name === 'Carla')?.id : undefined;
	if (!carlaSeat) throw new Error('sem lugar da Carla');
	carla.close();
	await ana.state('Carla offline', (s) => s.members.some((m) => m.id === carlaSeat && !m.connected));
	ok('fechar a conexão marca a pessoa como desconectada');
	ana.send({ t: 'remove', memberId: carlaSeat });
	await ana.state('Carla fora', (s) => !s.members.some((m) => m.id === carlaSeat));
	carla = await Phone.open(code, idC);
	await carla.error('removed');
	carla.close();
	ok('tirada desconectada: ao voltar recebe removed');

	ana.send({ t: 'finish' });
	await ana.state('partida encerrada', (s) => s.stage === 'ended');
	ana.send({ t: 'switch', gameId: 'paleta' });
	await ana.state('trocou para o Paleta', (s) => s.gameId === 'paleta' && s.stage === 'lobby' && s.members.length === 2);
	await beto2.state('Beto viu troca para o Paleta', (s) => s.gameId === 'paleta' && s.stage === 'lobby');
	ok('anfitriã trocou de jogo mantendo a mesma sala');

	ana.close();
	beto2.close();

	const lost = await Phone.open(generateRoomCode(), uid('c'));
	await lost.error('not-found');
	lost.close();
	ok('código inexistente: not-found');

	const old = await Phone.open(code, uid('d'), { v: '0' });
	await old.error('version');
	old.close();
	ok('versão diferente: version');

	const clash = await Phone.open(code, uid('e'), { create: 'chutometro' });
	await clash.error('taken');
	clash.close();
	ok('criar com código em uso: taken');
}

main().then(
	() => {
		console.log('smoke ok');
		process.exit(0);
	},
	(error: unknown) => {
		console.error(`FALHOU: ${error instanceof Error ? error.message : String(error)}`);
		process.exit(1);
	}
);
