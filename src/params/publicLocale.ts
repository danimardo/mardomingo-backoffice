// Parámetro `[[lang=publicLocale]]` de las páginas públicas (ADR 0016): los idiomas activos salvo el español, que va sin
// prefijo. Un prefijo de un idioma sin activar o desconocido no casa y la ruta responde 404.
import type { ParamMatcher } from '@sveltejs/kit';
import { locales } from '$lib/paraglide/runtime.js';
import { isPrefixLocale, type PrefixLocale } from '$lib/shared/locale';

export const match = ((param: string): param is PrefixLocale =>
	isPrefixLocale(param, locales)) satisfies ParamMatcher;
