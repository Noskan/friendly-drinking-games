// Jogos de sala que o servidor conhece. Só o servidor importa os dados (JSON) dos jogos.
import { createChutometroModule } from '#lib/games/chutometro/module.ts';
import { sePassouData } from '#lib/games/se-passou/logic.ts';
import type { AnyGameModule } from '#lib/sala/module.ts';
import type { RoomGameId } from '#lib/sala/protocol.ts';

export const MODULES: Record<RoomGameId, AnyGameModule> = {
	chutometro: createChutometroModule(sePassouData)
};
