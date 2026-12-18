import { prefersReducedMotion } from 'svelte/motion';

/** Relógio de uma prévia da home. */
export interface PreviewClock {
	/** Tocando de fato: `active()` verdadeiro e sem movimento reduzido. */
	readonly running: boolean;
	/** ms desde que começou a tocar; 0 quando parado. */
	readonly elapsed: number;
}

/**
 * Tempo decorrido enquanto a prévia toca, para alimentar o roteiro da cena. Chame na inicialização do
 * componente. Com movimento reduzido nunca toca (a prévia fica no quadro final). Com a aba escondida o
 * loop pausa e, ao voltar, continua do mesmo ponto.
 */
export function createPreviewClock(active: () => boolean): PreviewClock {
	const running = $derived(active() && !prefersReducedMotion.current);
	let elapsed = $state(0);

	$effect(() => {
		if (!running) {
			elapsed = 0;
			return;
		}
		// `shown` guarda o último valor fora do estado: ler `elapsed` aqui faria o efeito rodar a cada frame.
		let shown = 0;
		let base = 0;
		let frame = 0;
		const tick = (now: number) => {
			shown = now - base;
			elapsed = shown;
			frame = requestAnimationFrame(tick);
		};
		const resume = () => {
			cancelAnimationFrame(frame);
			base = performance.now() - shown;
			frame = requestAnimationFrame(tick);
		};
		const pause = () => cancelAnimationFrame(frame);
		const onVisibility = () => (document.hidden ? pause() : resume());

		elapsed = 0;
		if (!document.hidden) resume();
		document.addEventListener('visibilitychange', onVisibility);
		return () => {
			pause();
			document.removeEventListener('visibilitychange', onVisibility);
		};
	});

	return {
		get running() {
			return running;
		},
		get elapsed() {
			return elapsed;
		}
	};
}
