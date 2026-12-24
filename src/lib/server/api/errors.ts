// Formateador de errores de la API: `{ error: { code, message, details } }` (contracts/api-v1.md 1.4).
// Solo sale un código del catálogo, el texto de Paraglide y `details` documentados. Nunca la entrada recibida.
import { getLocale, type Locale as MessageLocale } from '$lib/paraglide/runtime.js';
import { AppTranslations } from '$lib/schemas/common/translations';
import { isLocale, type Locale } from '$lib/shared/locale';
import { translatedField } from '$lib/shared/translations';
import { AppError, ERROR_CODES, type ErrorCode } from '$lib/server/shared/errors';
import { ERROR_MESSAGES } from './error-messages';
import { jsonResponse } from './headers';

export interface ApiErrorBody {
	readonly error: {
		readonly code: ErrorCode;
		readonly message: string;
		readonly details: Readonly<Record<string, unknown>>;
	};
}

export interface ApiErrorOptions {
	readonly details?: Readonly<Record<string, unknown>>;
	/** Solo `MAINTENANCE` lo usa: el texto lo escribe el administrador (BE-FR-47). */
	readonly message?: string;
	/** Idioma de `message`; sin él, el de la petición en curso. Obligado fuera del middleware de Paraglide. */
	readonly locale?: MessageLocale;
	readonly headers?: Readonly<Record<string, string>>;
}

/**
 * `Retry-After` por defecto de los errores transitorios que no lo tenían (spec 002, LV-FR-10; research D-06): una petición
 * con la misma clave aún en curso, y los 503 de mantenimiento, freno de servicio y app desactivada. En mantenimiento no hay
 * hora de fin guardada, así que se usa el valor por defecto. `RATE_LIMITED` y el bloqueo de login traen el suyo.
 */
export const DEFAULT_RETRY_AFTER_SECONDS: Readonly<Partial<Record<ErrorCode, number>>> =
	Object.freeze({
		REQUEST_IN_PROGRESS: 2,
		MAINTENANCE: 300,
		SERVICE_LIMITED: 300,
		APP_DISABLED: 300
	});

function toLocale(value: string): Locale {
	return isLocale(value) ? value : 'es';
}

export function apiErrorBody(code: ErrorCode, options: ApiErrorOptions = {}): ApiErrorBody {
	return {
		error: {
			code,
			message:
				options.message ??
				ERROR_MESSAGES[code]({}, options.locale === undefined ? {} : { locale: options.locale }),
			details: options.details ?? {}
		}
	};
}

export function apiErrorResponse(code: ErrorCode, options: ApiErrorOptions = {}): Response {
	const retryAfter = DEFAULT_RETRY_AFTER_SECONDS[code];
	const hasRetryAfter = Object.keys(options.headers ?? {}).some(
		(name) => name.toLowerCase() === 'retry-after'
	);
	if (retryAfter === undefined || hasRetryAfter) {
		return jsonResponse(apiErrorBody(code, options), {
			status: ERROR_CODES[code],
			headers: options.headers ?? {}
		});
	}
	return jsonResponse(
		apiErrorBody(code, {
			...options,
			details: { retryAfterSeconds: retryAfter, ...options.details }
		}),
		{
			status: ERROR_CODES[code],
			headers: { ...options.headers, 'Retry-After': String(retryAfter) }
		}
	);
}

/** Respuesta para un error tipado; los `details` del error pasan tal cual (los define quien lo lanza). */
export function appErrorResponse(error: AppError): Response {
	// `MAINTENANCE` lleva el texto que escribió el administrador (BE-FR-47); no se repite en los detalles.
	if (error.code === 'MAINTENANCE' && typeof error.details.message === 'string') {
		const translations = AppTranslations.safeParse(error.details.translations ?? {});
		const message = translatedField(
			error.details.message,
			translations.success ? translations.data : {},
			'maintenanceMessage',
			toLocale(getLocale())
		);
		return apiErrorResponse(error.code, { message: message.text });
	}
	if (error.code === 'RATE_LIMITED' && typeof error.details.retryAfterSeconds === 'number') {
		return apiErrorResponse(error.code, {
			details: { retryAfterSeconds: error.details.retryAfterSeconds },
			headers: { 'Retry-After': String(error.details.retryAfterSeconds) }
		});
	}
	// Bloqueo por intentos fallidos (BE-FR-67): los detalles conservan los minutos y la cabecera los da en segundos.
	if (
		error.code === 'LOGIN_TEMPORARILY_LOCKED' &&
		typeof error.details.retryAfterMinutes === 'number'
	) {
		return apiErrorResponse(error.code, {
			details: { retryAfterMinutes: error.details.retryAfterMinutes },
			headers: { 'Retry-After': String(error.details.retryAfterMinutes * 60) }
		});
	}
	return apiErrorResponse(error.code, { details: error.details });
}

/** `VALIDATION_ERROR` con la ruta del primer campo inválido (`details.field`), nunca su valor. */
export function validationErrorResponse(field: string): Response {
	return apiErrorResponse('VALIDATION_ERROR', { details: { field } });
}
