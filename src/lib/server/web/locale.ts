// Paso de idioma de `handle` (contracts/locale.md; ADR 0016): lee la cookie, la cabecera y la cuenta, resuelve con
// `$lib/shared/locale` y deja el resultado en `locals`. Paraglide lo recoge con una estrategia propia.
import { getRequestEvent } from '$app/server';
import { redirect, type Handle, type RequestEvent } from '@sveltejs/kit';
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
	localizedPathOf,
	preferredLocaleOf,
	resolveLocale,
	type Locale,
	type LocaleSurface
} from '$lib/shared/locale';

export const LOCALE_COOKIE = 'mm_locale';

const API_PREFIX = '/api/v1/';
const ADMIN_PATH = '/admin';
/** Las páginas con dirección por idioma se reconocen por el id de su ruta. */
const PUBLIC_ROUTE_PARAM = '[[lang=publicLocale]]';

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

/**
 * Destino de una dirección pública sin prefijo abierta por quien prefiere otro idioma (ID-FR-011), o `undefined`. Sin
 * preferencia declarada no se redirige: los buscadores reciben la dirección que piden.
 */
function redirectPathOf(event: RequestEvent, account: string | null): string | undefined {
	if (event.request.method !== 'GET' && event.request.method !== 'HEAD') return undefined;
	const preferred = preferredLocaleOf({
		enabled: enabledLocales(),
		cookie: event.cookies.get(LOCALE_COOKIE),
		account,
		acceptLanguage: event.request.headers.get('accept-language')
	});
	if (preferred === undefined || preferred === 'es') return undefined;
	return `${localizedPathOf(event.url.pathname, preferred)}${event.url.search}`;
}

/** Va detrás de la sesión, porque el idioma de la cuenta cuenta, y delante del middleware de Paraglide. */
export const localeStep: Handle = ({ event, resolve }) => {
	// La cuenta aún no guarda idioma (lote 4).
	const account = null;
	const isPublic = event.route.id?.includes(PUBLIC_ROUTE_PARAM) === true;
	const prefix = isPublic ? event.params.lang : undefined;
	if (isPublic && prefix === undefined) {
		const location = redirectPathOf(event, account);
		if (location !== undefined) {
			// Una navegación del cliente pide datos: la redirección la traduce SvelteKit.
			if (event.isDataRequest) redirect(303, location);
			return new Response(null, {
				status: 303,
				headers: { location, vary: 'Accept-Language, Cookie', 'cache-control': 'private' }
			});
		}
	}
	// En una página pública manda la dirección, no la elección ni el navegador.
	const locale = isPublic
		? resolveLocale({
				enabled: enabledLocales(),
				surface: 'public',
				pathLocale: prefix
			})
		: localeOfRequest(event, account);
	event.locals.locale = locale;
	event.locals.formatTag = formatTagForRequest(event, locale);
	return resolve(event);
};

defineCustomServerStrategy('custom-request', {
	getLocale: () => getRequestEvent().locals.locale
});
