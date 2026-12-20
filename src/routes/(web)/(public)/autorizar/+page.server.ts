// `/autorizar` (spec 003; contracts/api-v1.md 11.1; OA-FR-01 a OA-FR-04, OA-FR-12; ADR 0013). La app de escritorio abre esta
// dirección en el navegador con los parámetros del flujo Authorization Code con PKCE. Si valen, crea la solicitud y redirige
// (303) a `/autorizar/<id>`, donde ya no viaja el desafío. Si no, muestra una página de error **sin redirigir nunca al
// retorno** (RFC 6749 §4.1.2.1) y sin decir qué parámetro falló. Nada de lo que llega se registra.
import { error, redirect } from '@sveltejs/kit';
import { resolve } from '$app/paths';
import { getComposition } from '$lib/server/composition.cache';
import { AppError } from '$lib/server/shared/errors';
import { clientIpOf } from '$lib/server/web/actions';
import type { PageServerLoad } from './$types';

/** Parámetros de la URL como texto: solo el primer valor de cada uno (un parámetro repetido no cambia lo validado). */
function queryOf(url: URL): Record<string, string> {
	const query: Record<string, string> = {};
	for (const [key, value] of url.searchParams) {
		if (!(key in query)) query[key] = value;
	}
	return query;
}

export const load: PageServerLoad = ({ url, setHeaders, getClientAddress, locals }) => {
	setHeaders({ 'cache-control': 'private, no-store', 'referrer-policy': 'no-referrer' });
	let result;
	try {
		result = getComposition().accounts.startAuthorization({
			query: queryOf(url),
			remoteIp: clientIpOf(getClientAddress)
		});
	} catch (caught) {
		if (caught instanceof AppError && caught.code === 'RATE_LIMITED') {
			const seconds = caught.details.retryAfterSeconds;
			setHeaders({ 'retry-after': String(typeof seconds === 'number' ? seconds : 60) });
			error(429, { message: 'RATE_LIMITED', requestId: locals.requestId });
		}
		throw caught;
	}
	if (result.kind === 'rejected') return { rejected: true as const };
	redirect(303, resolve(`/autorizar/${result.requestId}`));
};
