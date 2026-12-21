// E16 · `POST /api/v1/auth/token` (contracts/api-v1.md 11.2; spec 003, OA-FR-07, OA-FR-08, OA-FR-12, OA-FR-13): canje del código de
// autorización por la sesión de app, con el verificador PKCE. Cliente público: sin `Authorization` ni secreto. Requiere
// `X-App-Id`: el paso «app» de `hooks.server.ts` ya lo ha resuelto. La respuesta es la de `POST /auth/login` y no se guarda en
// caché. Todo fallo del código es `INVALID_GRANT`, con el mismo mensaje y los mismos `details`. Nada de lo que llega (código,
// verificador, retorno) se registra.
import { apiFallback, apiRoute } from '$lib/server/api/handler';
import { validationErrorResponse } from '$lib/server/api/errors';
import { requireApp } from '$lib/server/api/session';
import { jsonResponse } from '$lib/server/api/headers';
import { firstIssuePath, jsonBodyOf } from '$lib/server/api/body';
import { getComposition } from '$lib/server/composition.cache';
import { TokenRequestBody } from '$lib/server/features/accounts';
import { clientIpOf } from '$lib/server/web/actions';

export const POST = apiRoute(async (event) => {
	const app = requireApp(event);
	const parsed = TokenRequestBody.safeParse(await jsonBodyOf(event.request));
	if (!parsed.success) return validationErrorResponse(firstIssuePath(parsed.error.issues));

	const result = getComposition().accounts.redeemAuthorization({
		code: parsed.data.code,
		verifier: parsed.data.code_verifier,
		redirectUri: parsed.data.redirect_uri,
		appId: app.id,
		appVersion: app.version,
		deviceName: app.deviceName,
		remoteIp: clientIpOf(event.getClientAddress)
	});
	return jsonResponse(result, { status: 200, headers: { 'cache-control': 'no-store' } });
});

export const fallback = apiFallback(['POST']);
