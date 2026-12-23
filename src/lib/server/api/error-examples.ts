// Ejemplos de respuesta de error de `/ai/*` (spec 002, T047; LV-FR-06, LV-FR-10, LV-FR-16). Cada ejemplo se construye con el
// mismo formateador que usa la API (`apiErrorResponse`), de modo que el mensaje, el estado, la cabecera `Retry-After` y los
// `details` por defecto no pueden separarse del código. Los `details` son los que lanza el servicio de cada caso, y los valores
// son ilustrativos. El fichero publicado es `docs/api/ejemplos-errores.json` (`pnpm docs:api`).
import { ERROR_CODES, type ErrorCode } from '$lib/server/shared/errors';
import { apiErrorBody, DEFAULT_RETRY_AFTER_SECONDS } from './errors';

export interface ErrorExample {
	readonly code: ErrorCode;
	/** Cuándo se produce (el caso que distingue este ejemplo de otro del mismo código). */
	readonly when: string;
	/** Los `details` que lleva (el formateador añade `retryAfterSeconds` en los transitorios). */
	readonly details?: Readonly<Record<string, unknown>>;
	/** Cabeceras relevantes de la respuesta. */
	readonly headers?: Readonly<Record<string, string>>;
}

/** Códigos que pueden devolver `/ai/chat`, `/ai/transcribe`, `/ai/image` y `/ai/speech`: cada uno tiene al menos un ejemplo. */
export const AI_ERROR_CODES: readonly ErrorCode[] = Object.freeze([
	'VALIDATION_ERROR',
	'UNKNOWN_APP',
	'UNAUTHENTICATED',
	'INSUFFICIENT_BALANCE',
	'DAILY_FREE_LIMIT_REACHED',
	'EMAIL_NOT_VERIFIED',
	'ACCOUNT_BLOCKED',
	'TERMS_ACCEPTANCE_REQUIRED',
	'REQUEST_IN_PROGRESS',
	'DUPLICATE_REQUEST',
	'PAYLOAD_TOO_LARGE',
	'AUDIO_TOO_LONG',
	'OPERATION_TOO_EXPENSIVE',
	'CHARGE_LIMIT_EXCEEDED',
	'VOICE_UNAVAILABLE',
	'UPGRADE_REQUIRED',
	'RATE_LIMITED',
	'INTERNAL_ERROR',
	'PROVIDER_ERROR',
	'TRANSCRIPTION_FAILED',
	'MAINTENANCE',
	'SERVICE_LIMITED',
	'APP_DISABLED',
	'PROVIDER_TIMEOUT'
] as const);

export const ERROR_EXAMPLES: readonly ErrorExample[] = Object.freeze([
	{
		code: 'VALIDATION_ERROR',
		when: 'Campo inválido; `field` es la ruta, nunca el valor',
		details: { field: 'turns' }
	},
	{
		code: 'VALIDATION_ERROR',
		when: 'Un hablante sin voz en /ai/speech',
		details: { field: 'voices.B' }
	},
	{ code: 'UNKNOWN_APP', when: 'X-App-Id desconocido', details: { field: 'app' } },
	{ code: 'UNAUTHENTICATED', when: 'Sin sesión válida para la app' },
	{
		code: 'INSUFFICIENT_BALANCE',
		when: 'No hay saldo (`reason: "balance"`)',
		details: {
			requiredMicro: 1_520_000,
			availableMicro: 300_000,
			totalMicro: 300_000,
			reservedMicro: 0,
			debtMicro: 0,
			reason: 'balance'
		}
	},
	{
		code: 'INSUFFICIENT_BALANCE',
		when: 'Hay saldo, pero lo reservan otras peticiones (`reason: "reserve"`)',
		details: {
			requiredMicro: 1_520_000,
			availableMicro: 200_000,
			totalMicro: 2_000_000,
			reservedMicro: 1_800_000,
			debtMicro: 0,
			reason: 'reserve'
		}
	},
	{
		code: 'INSUFFICIENT_BALANCE',
		when: 'Deuda abierta (`reason: "debt"`)',
		details: {
			requiredMicro: 1_520_000,
			availableMicro: 0,
			totalMicro: 0,
			reservedMicro: 0,
			debtMicro: 400_000,
			reason: 'debt'
		}
	},
	{
		code: 'DAILY_FREE_LIMIT_REACHED',
		when: 'Cuenta sin compra real que agota su tope gratuito diario'
	},
	{ code: 'EMAIL_NOT_VERIFIED', when: 'Cuenta sin verificar' },
	{ code: 'ACCOUNT_BLOCKED', when: 'Cuenta bloqueada por el administrador' },
	{
		code: 'TERMS_ACCEPTANCE_REQUIRED',
		when: 'Documentos legales pendientes de aceptar (POST /me/accept-terms)',
		details: { pending: [{ document: 'terms', version: '2026-12-01' }] }
	},
	{
		code: 'REQUEST_IN_PROGRESS',
		when: 'La misma Idempotency-Key sigue en curso; reintenta tras `Retry-After`',
		headers: { 'Retry-After': '2' }
	},
	{
		code: 'DUPLICATE_REQUEST',
		when: 'La misma Idempotency-Key ya se entregó',
		details: { operationId: 'op_01HZX8K2', chargedMicro: 776_480 }
	},
	{
		code: 'PAYLOAD_TOO_LARGE',
		when: 'Texto por encima de `maxTextChars` o `maxCharsPerRequest`',
		details: { maxChars: 100_000 }
	},
	{ code: 'PAYLOAD_TOO_LARGE', when: 'Imagen por encima de `maxImageMb`', details: { maxMb: 2 } },
	{
		code: 'PAYLOAD_TOO_LARGE',
		when: 'Más turnos de los que admite la operación de voz',
		details: { maxTurns: 100 }
	},
	{
		code: 'PAYLOAD_TOO_LARGE',
		when: 'Más hablantes de los que admite la operación de voz',
		details: { maxSpeakers: 1 }
	},
	{
		code: 'AUDIO_TOO_LONG',
		when: 'Audio más largo que `maxAudioSeconds` más la tolerancia',
		details: { maxSeconds: 300 }
	},
	{
		code: 'OPERATION_TOO_EXPENSIVE',
		when: 'El coste máximo estimado supera el tope de la operación',
		details: { estimatedMicro: 50_000_000, maxMicro: 40_000_000 }
	},
	{
		code: 'CHARGE_LIMIT_EXCEEDED',
		when: 'La estimación por lo alto supera `maxChargeMicro`; no se llama al proveedor ni se cobra',
		details: { estimatedMicro: 50_000_000, maxChargeMicro: 40_000_000 }
	},
	{
		code: 'VOICE_UNAVAILABLE',
		when: 'Voz inexistente, retirada o de otro proveedor',
		details: { field: 'voices' }
	},
	{ code: 'UPGRADE_REQUIRED', when: 'La app está por debajo de la versión mínima' },
	{
		code: 'RATE_LIMITED',
		when: 'Se supera `limits.requestsPerMinute`',
		details: { retryAfterSeconds: 42 },
		headers: { 'Retry-After': '42' }
	},
	{ code: 'INTERNAL_ERROR', when: 'Error interno inesperado' },
	{
		code: 'PROVIDER_ERROR',
		when: 'El proveedor falló o devolvió una respuesta inválida; sin cobro'
	},
	{
		code: 'PROVIDER_ERROR',
		when: 'El proveedor rechazó el contenido por moderación; sin cobro y sin reintento posible',
		details: { retryable: false }
	},
	{
		code: 'TRANSCRIPTION_FAILED',
		when: 'Fallaron la transcripción principal y la de respaldo',
		details: { primaryError: 'timeout', backupError: 'unavailable' }
	},
	{
		code: 'MAINTENANCE',
		when: 'Mantenimiento global o de la app',
		headers: { 'Retry-After': '300' }
	},
	{
		code: 'SERVICE_LIMITED',
		when: 'Freno global de gasto activo',
		headers: { 'Retry-After': '300' }
	},
	{ code: 'APP_DISABLED', when: 'La app está desactivada', headers: { 'Retry-After': '300' } },
	{ code: 'PROVIDER_TIMEOUT', when: 'Se agotó el tiempo total de la operación; sin cobro' }
] as const satisfies readonly ErrorExample[]);

/** Documento publicado: el estado HTTP y el cuerpo exacto que produce el formateador de la API. */
export function errorExamplesDocument() {
	return {
		description:
			'Ejemplos de respuesta de error de /ai/*. `body` es el cuerpo exacto; los valores de `details` son ilustrativos.',
		examples: ERROR_EXAMPLES.map((example) => {
			const retryAfter = DEFAULT_RETRY_AFTER_SECONDS[example.code];
			const details =
				retryAfter === undefined
					? (example.details ?? {})
					: { retryAfterSeconds: retryAfter, ...example.details };
			return {
				code: example.code,
				status: ERROR_CODES[example.code],
				when: example.when,
				...(example.headers === undefined ? {} : { headers: example.headers }),
				body: apiErrorBody(example.code, { details })
			};
		})
	};
}
