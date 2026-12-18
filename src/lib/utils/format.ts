// Separador de milhar só a partir de 5 dígitos: anos ficam "1888" e não "1.888".
const numberFormat = new Intl.NumberFormat('pt-BR', { useGrouping: 'min2', maximumFractionDigits: 2 });

/** Número pronto para exibir em pt-BR: "384.400", "13,29", "1888". */
export function formatNumber(value: number): string {
	return numberFormat.format(value);
}
