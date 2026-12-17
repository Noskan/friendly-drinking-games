import { cubicOut } from 'svelte/easing';
import { prefersReducedMotion } from 'svelte/motion';
import { fade, fly, slide } from 'svelte/transition';

/** Duração respeitando a preferência do sistema por menos movimento (0 = sem animação). */
export function ms(duration: number): number {
	return prefersReducedMotion.current ? 0 : duration;
}

/** Entrada de uma tela inteira. Use com `in:screenIn` dentro de um `.stage`. */
export function screenIn(node: Element) {
	return fly(node, { y: 16, duration: ms(220), delay: ms(100), easing: cubicOut });
}

/** Saída de uma tela inteira. Use com `out:screenOut` dentro de um `.stage`. */
export function screenOut(node: Element) {
	return fade(node, { duration: ms(150) });
}

/** Itens de lista entrando/saindo (ex.: jogadores no setup). */
export function listItem(node: Element) {
	return slide(node, { duration: ms(180), easing: cubicOut });
}

/** Tempo em que uma tela recém-chegada ignora toques. Cobre o segundo toque de um toque duplo. */
const SETTLE_MS = 400;

/**
 * Attachment para a tela que entra num `{#key}`: ignora toques por um instante. Sem isso, o segundo
 * toque de um toque duplo cai no botão que a tela nova tem no mesmo lugar (ex.: "Travar" e "Próxima").
 * Vale também com movimento reduzido, quando a troca de tela é instantânea.
 * Usa `pointer-events` e não `inert`: a transição de entrada do Svelte restaura o `inert` do elemento.
 * Uso: `<div {@attach settleTaps} in:screenIn out:screenOut>`.
 */
export function settleTaps(node: HTMLElement) {
	node.style.pointerEvents = 'none';
	const timer = setTimeout(() => node.style.removeProperty('pointer-events'), SETTLE_MS);
	return () => clearTimeout(timer);
}
