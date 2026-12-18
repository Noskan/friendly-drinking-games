import { defineEnvVars } from '@sveltejs/kit/env';

export const variables = defineEnvVars({
	SALA_HOST: {
		public: true,
		static: true,
		description:
			'host[:porta] do servidor de salas (ex.: rodada-salas.lucascbernardoni.workers.dev). Vazio: <hostname da página>:8787, o wrangler dev local.',
		schema: (value) => value ?? ''
	}
});
