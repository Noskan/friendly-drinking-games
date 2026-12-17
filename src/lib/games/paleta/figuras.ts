// SVGs dos modos de figura do Paleta (escudos e marcas). As pastas `escudos/` e `marcas/` são geradas por
// `npm run escudos:processar` e `npm run marcas:processar`; não edite os JSONs nem os SVGs à mão.
import rawEscudos from './escudos/escudos.json';
import rawMarcas from './marcas/marcas.json';
import { validateFiguras, type FiguraCollection } from './validarFiguras.ts';

/** SVGs carregados sob demanda, para o modo não baixar a coleção inteira de uma vez. */
const svgLoaders = import.meta.glob<string>(['./escudos/*.svg', './marcas/*.svg'], {
	query: '?raw',
	import: 'default'
});

/** Ids que têm SVG na pasta da coleção. */
function idsWithSvg(collection: FiguraCollection): string[] {
	const prefix = `./${collection}/`;
	return Object.keys(svgLoaders)
		.filter((path) => path.startsWith(prefix))
		.map((path) => path.slice(prefix.length, -'.svg'.length));
}

validateFiguras('escudos', rawEscudos, idsWithSvg('escudos'));
validateFiguras('marcas', rawMarcas, idsWithSvg('marcas'));

/** Texto do SVG da figura, para pôr inline e pintar com `color`. */
export function loadFiguraSvg(collection: FiguraCollection, id: string): Promise<string> {
	const load = svgLoaders[`./${collection}/${id}.svg`];
	if (!load) return Promise.reject(new Error(`paleta/${collection}: figura inexistente: ${id}`));
	return load();
}
