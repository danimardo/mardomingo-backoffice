// Paso de idioma de `handle` (contracts/locale.md; ADR 0016): lee la cookie, la cabecera y la cuenta, resuelve con
// `$lib/shared/locale` y deja el resultado en `locals`. Paraglide lo recoge con una estrategia propia.
import { getRequestEvent } from '$app/server';
import { redirect, type Cookies, type Handle, type RequestEvent } from '@sveltejs/kit';
import { defineCustomServerStrategy } from '$lib/paraglide/runtime.js';
import { safeInternalPath } from '$lib/appearance/preferences';
import { enabledLocales, messageLocaleOf } from '$lib/server/shared/locales';
import { PUBLIC_PATHS } from './seo';
import {
	formatTagOf,
	LOCALES,
	localizedPathOf,
	preferredLocaleOf,
	resolveLocale,
	unprefixedPathOf,
	type Locale,
	type LocaleSurface
} from '$lib/shared/locale';

export const LOCALE_COOKIE = 'mm_locale';

const API_PREFIX = '/api/v1/';
const ADMIN_PATH = '/admin';
/** Las páginas con dirección por idioma se reconocen por el id de su ruta. */
const PUBLIC_ROUTE_PARAM = '[[lang=publicLocale]]';

export { enabledLocales, messageLocaleOf };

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

const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

/**
 * Recuerda la elección de idioma en el navegador (contracts/locale.md, «Cookies»). `Secure` lo pone SvelteKit en todo origen
 * salvo `http://localhost`, donde WebKit descartaría la cookie.
 */
export function writeLocaleCookie(cookies: Cookies, locale: Locale): void {
	cookies.set(LOCALE_COOKIE, locale, {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		maxAge: ONE_YEAR_SECONDS
	});
}

/**
 * Idioma que pide el navegador (o la app) al iniciar sesión, para una cuenta que aún no tiene ninguno: la elección guardada
 * y, si no, `Accept-Language`. La API no lee cookies. `undefined` si no hay ninguna indicación.
 */
export function localeHintOf(event: LocaleRequest): Locale | undefined {
	return preferredLocaleOf({
		enabled: enabledLocales(),
		cookie: surfaceOf(event.url.pathname) === 'api' ? undefined : event.cookies.get(LOCALE_COOKIE),
		acceptLanguage: event.request.headers.get('accept-language')
	});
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
	// El enlace al español vinculante desde un documento legal (ID-FR-022) no puede volver a redirigirse.
	if (event.url.searchParams.get('idioma') === 'es') return undefined;
	const preferred = preferredLocaleOf({
		enabled: enabledLocales(),
		cookie: event.cookies.get(LOCALE_COOKIE),
		account,
		acceptLanguage: event.request.headers.get('accept-language')
	});
	if (preferred === undefined || preferred === 'es') return undefined;
	return `${localizedPathOf(event.url.pathname, preferred)}${event.url.search}`;
}

const APP_PAGE = /^\/apps\/[^/]+$/;

/**
 * Adónde vuelve el selector de idioma: la misma página. Una pública cambia de prefijo (su idioma lo manda la dirección) y
 * pierde `idioma=es`, que solo sirve para abrir el texto vinculante.
 */
export function languageTargetOf(redirectTo: string | null | undefined, locale: Locale): string {
	const url = new URL(safeInternalPath(redirectTo), 'http://interno.invalid');
	const lang = LOCALES.find((item) => url.pathname.split('/')[1] === item);
	const path = unprefixedPathOf(url.pathname, lang);
	if (!PUBLIC_PATHS.includes(path) && !APP_PAGE.test(path))
		return safeInternalPath(`${url.pathname}${url.search}`);
	url.searchParams.delete('idioma');
	return safeInternalPath(`${localizedPathOf(path, locale)}${url.search}`);
}

/** Va detrás de la sesión, porque el idioma de la cuenta cuenta, y delante del middleware de Paraglide. */
export const localeStep: Handle = ({ event, resolve }) => {
	const account = event.locals.user?.locale ?? null;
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
