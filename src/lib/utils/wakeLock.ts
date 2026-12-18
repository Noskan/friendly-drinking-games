/**
 * Mantém a tela acesa enquanto a página estiver visível. O navegador solta a trava quando a aba
 * some; ao voltar, pede de novo. Devolve a função que solta a trava (para o retorno de um $effect).
 * Sem suporte (ou sem permissão), não faz nada.
 */
export function keepScreenOn(): () => void {
	if (!('wakeLock' in navigator)) return () => {};
	let active = true;
	let sentinel: WakeLockSentinel | null = null;
	const request = () =>
		navigator.wakeLock
			.request('screen')
			.then((s) => {
				if (active) sentinel = s;
				else void s.release();
			})
			.catch(() => {});
	const onVisibility = () => {
		if (document.visibilityState === 'visible' && (!sentinel || sentinel.released)) void request();
	};
	void request();
	document.addEventListener('visibilitychange', onVisibility);
	return () => {
		active = false;
		document.removeEventListener('visibilitychange', onVisibility);
		sentinel?.release().catch(() => {});
	};
}
