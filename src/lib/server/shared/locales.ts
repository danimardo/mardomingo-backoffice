// Idiomas compilados en el servidor (ADR 0016): los activos son los `locales` de `project.inlang/settings.json`. Lo usan el
// paso de idioma de la web y las funcionalidades que escriben a una persona fuera de una petición (correos).
import {
	baseLocale,
	locales,
	toLocale,
	type Locale as MessageLocale
} from '$lib/paraglide/runtime.js';
import { isLocale, type Locale } from '$lib/shared/locale';

export function enabledLocales(): readonly Locale[] {
	const compiled: readonly string[] = locales;
	return compiled.filter(isLocale);
}

/** El idioma, con el tipo de los mensajes compilados (para `m.clave({}, { locale })`). */
export function messageLocaleOf(locale: Locale): MessageLocale {
	return toLocale(locale) ?? baseLocale;
}
