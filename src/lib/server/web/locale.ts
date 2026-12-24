// Paso de idioma de `handle` (contracts/locale.md; ADR 0016): lee la cookie, la cabecera y la cuenta, resuelve con
// `$lib/shared/locale` y deja el resultado en `locals`. Paraglide lo recoge con una estrategia propia.
import { getRequestEvent } from '$app/server';
import type { Handle, RequestEvent } from '@sveltejs/kit';
import {
	baseLocale,
	defineCustomServerStrategy,
	locales,
	toLocale,
	type Locale as MessageLocale
} from '$lib/paraglide/runtime.js';
import {
	formatTagOf,
	isLocale,
	resolveLocale,
	type Locale,
	type LocaleSurface
} from '$lib/shared/locale';

export const LOCALE_COOKIE = 'mm_locale';

const API_PREFIX = '/api/v1/';
const ADMIN_PATH = '/admin';

/** Idiomas activos: los `locales` de `project.inlang/settings.json`, ya compilados. */
export function enabledLocales(): readonly Locale[] {
	const compiled: readonly string[] = locales;
	return compiled.filter(isLocale);
}

function surfaceOf(pathname: string): LocaleSurface {
	if (pathname.startsWith(API_PREFIX)) return 'api';
	if (pathname === ADMIN_PATH || pathname.startsWith(`${ADMIN_PATH}/`)) return 'admin';
	return 'web';
}

type LocaleRequest = Pick<RequestEvent, 'url' | 'request' | 'cookies'>;

/**
 * Idioma de una petición. Sirve también a las respuestas que salen antes de este paso, que aún no conocen la cuenta.
 */
export function localeOfRequest(event: LocaleRequest, account: string | null = null): Locale {
	return resolveLocale({
		enabled: enabledLocales(),
		surface: surfaceOf(event.url.pathname),
		cookie: event.cookies.get(LOCALE_COOKIE),
		account,
		acceptLanguage: event.request.headers.get('accept-language')
	});
}

/** El idioma, con el tipo de los mensajes compilados (para `m.clave({}, { locale })`). */
export function messageLocaleOf(locale: Locale): MessageLocale {
	return toLocale(locale) ?? baseLocale;
}

/** Con un solo idioma activo no se usa la región del navegador: los formatos siguen siendo los de siempre. */
function formatTagForRequest(event: LocaleRequest, locale: Locale): string {
	const regional =
		surfaceOf(event.url.pathname) !== 'admin' && enabledLocales().length > 1
			? event.request.headers.get('accept-language')
			: null;
	return formatTagOf(locale, regional);
}

/** Va detrás de la sesión, porque el idioma de la cuenta cuenta, y delante del middleware de Paraglide. */
export const localeStep: Handle = ({ event, resolve }) => {
	// La cuenta aún no guarda idioma (lote 4).
	const locale = localeOfRequest(event);
	event.locals.locale = locale;
	event.locals.formatTag = formatTagForRequest(event, locale);
	return resolve(event);
};

defineCustomServerStrategy('custom-request', {
	getLocale: () => getRequestEvent().locals.locale
});
