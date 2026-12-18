// Worker do servidor de salas: confere a origem e entrega a conexão ao Durable Object da sala
// (/parties/sala/<CÓDIGO>). Toda regra fica em src/lib/sala e nos módulos dos jogos.
import { routePartykitRequest } from 'partyserver';
import { normalizeRoomCode } from '#lib/sala/code.ts';

export { Sala } from './sala.ts';

/** Sem header Origin (ex.: script de teste) passa; com Origin, só as da lista (ou "*"). */
function originAllowed(origin: string | null, allowed: string): boolean {
	if (origin === null) return true;
	const list = allowed.split(',').map((item) => item.trim());
	return list.includes('*') || list.includes(origin);
}

export default {
	async fetch(request, env) {
		const response = await routePartykitRequest(request, env, {
			onBeforeConnect(req, lobby) {
				if (normalizeRoomCode(lobby.name) !== lobby.name) return new Response('Sala inválida', { status: 404 });
				if (!originAllowed(req.headers.get('Origin'), env.ALLOWED_ORIGINS)) {
					return new Response('Origem não permitida', { status: 403 });
				}
			}
		});
		return response ?? new Response('Não encontrado', { status: 404 });
	}
} satisfies ExportedHandler<Env>;
