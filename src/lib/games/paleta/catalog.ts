// Modos do Paleta montados com as figuras dos JSONs gerados por `escudos:processar`, `marcas:processar`,
// `bandeiras:processar` e `pokemon:processar`.
// Só o site, os testes e `server/modules.ts` importam este arquivo: o módulo da sala recebe as listas por
// parâmetro.
import rawBandeiras from './bandeiras/bandeiras.json' with { type: 'json' };
import rawEscudos from './escudos/escudos.json' with { type: 'json' };
import rawMarcas from './marcas/marcas.json' with { type: 'json' };
import rawPokemon from './pokemon/pokemon.json' with { type: 'json' };
import { createModes, findMode, type PaletaFiguras } from './modes.ts';
import type { PaletaModeId, PaletaModeLogic } from './types.ts';

export const PALETA_FIGURAS: PaletaFiguras = {
	escudos: rawEscudos,
	marcas: rawMarcas,
	bandeiras: rawBandeiras,
	pokemon: rawPokemon
};

export const MODES = createModes(PALETA_FIGURAS);

export function getMode(id: PaletaModeId): PaletaModeLogic {
	const mode = findMode(MODES, id);
	if (!mode) throw new Error(`Paleta: modo não registrado: ${id}`);
	return mode;
}
