// Contrato de la API de cuentas para las apps (contracts/api-v1.md E02–E05, 3.1, 3.2; T129). Los esquemas validan lo que
// entra en las rutas y describen lo que sale en OpenAPI. Los ids llevan prefijo `Accounts` para no chocar con otras
// funcionalidades.
import * as z from 'zod';

/** E02: login de app. Esquema estricto: un campo de más es un error de validación. */
export const AppLoginBody = z
	.strictObject({
		email: z.email().max(254),
		password: z.string().min(1).max(128)
	})
	.meta({ id: 'AccountsLoginBody' });

/** E05: reenvío de verificación. La respuesta es siempre `202` sin cuerpo, así que solo el cuerpo de entrada tiene forma. */
export const ResendVerificationBody = z
	.strictObject({ email: z.email().max(254) })
	.meta({ id: 'AccountsResendVerificationBody' });

/** Pendientes de aceptar (3.2): documento y versión vigente que la cuenta aún no ha aceptado. */
export const PendingAcceptanceSchema = z
	.object({
		document: z.enum(['terms', 'privacy', 'aup']),
		version: z.string()
	})
	.meta({ id: 'AccountsPendingAcceptance' });

/** E02, respuesta: token de la sesión de la app, usuario, caducidad y documentos pendientes. */
export const AppLoginResponse = z
	.object({
		token: z.string(),
		expiresAt: z.iso.datetime(),
		user: z.object({ email: z.string(), roles: z.array(z.string()) }),
		pendingAcceptances: z.array(PendingAcceptanceSchema)
	})
	.meta({ id: 'AccountsAppLoginResponse' });

// ---------------------------------------------------------------------------------------------------------------------
// Inicio de sesión de apps de escritorio por el navegador (spec 003; OAuth 2.0 Authorization Code + PKCE, ADR 0013)

/** `state` de OAuth: 8–512 caracteres sin escapes (OA-FR-02). */
const OAUTH_STATE = /^[A-Za-z0-9._~-]{8,512}$/;
/** `code_challenge` de S256: SHA-256 en base64url sin relleno, siempre 43 caracteres. */
const OAUTH_CHALLENGE = /^[A-Za-z0-9_-]{43}$/;
/** `code_verifier` (RFC 7636, 4.1): 43–128 caracteres no reservados. */
const OAUTH_VERIFIER = /^[A-Za-z0-9._~-]{43,128}$/;
/** Código de autorización: 32 bytes aleatorios en base64url, 43 caracteres. */
const OAUTH_CODE = /^[A-Za-z0-9_-]{43}$/;

/** `GET /autorizar`: lo que la app pone en la URL que abre en el navegador (OA-FR-01). */
export const AuthorizeQuery = z
	.strictObject({
		response_type: z.literal('code'),
		client_id: z
			.string()
			.min(1)
			.max(64)
			.regex(/^[a-z0-9][a-z0-9-]*$/),
		redirect_uri: z.string().min(1).max(200),
		state: z.string().regex(OAUTH_STATE),
		code_challenge: z.string().regex(OAUTH_CHALLENGE),
		code_challenge_method: z.literal('S256'),
		intent: z.enum(['login', 'register']).default('login'),
		device_name: z.string().max(200).optional()
	})
	.meta({ id: 'AccountsAuthorizeQuery' });

/** `POST /auth/token`: canje del código (OA-FR-07). Cliente público: sin `client_secret`. */
export const TokenRequestBody = z
	.strictObject({
		grant_type: z.literal('authorization_code'),
		code: z.string().regex(OAUTH_CODE),
		code_verifier: z.string().regex(OAUTH_VERIFIER),
		redirect_uri: z.string().min(1).max(200)
	})
	.meta({ id: 'AccountsTokenRequestBody' });
