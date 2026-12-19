// Separador de milhar só a partir de 5 dígitos: anos ficam "1888" e não "1.888".
const numberFormat = new Intl.NumberFormat('pt-BR', { useGrouping: 'min2', maximumFractionDigits: 2 });

/** Número pronto para exibir em pt-BR: "384.400", "13,29", "1888". */
export function formatNumber(value: number): string {
	return numberFormat.format(value);
}

/** "2026-11-30" → "30/11/26". Montado da string, sem Date, para não depender de fuso. */
export function formatAsOf(iso: string): string {
	const [year = '', month = '', day = ''] = iso.split('-');
	return `${day}/${month}/${year.slice(-2)}`;
}

/** Lista de nomes em pt-BR: "Ana", "Ana e Beto", "Ana, Beto e Caio". */
export function joinNames(names: readonly string[]): string {
	if (names.length <= 1) return names.join('');
	return `${names.slice(0, -1).join(', ')} e ${names.at(-1)}`;
}

/** Segundos com uma casa, arredondados para cima, com vírgula: 9900 → "9,9". Sem o "s". */
export function formatSeconds(ms: number): string {
	return (Math.ceil(ms / 100) / 10).toFixed(1).replace('.', ',');
}
