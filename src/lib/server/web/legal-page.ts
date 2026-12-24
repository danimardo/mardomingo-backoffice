// Modelo de vista de las páginas legales públicas W04–W07 (contracts/web-routes.md; BE-FR-60). Las cuatro rutas comparten
// esta lectura: el documento vigente o `404` si todavía no hay versión publicada.
import { error } from '@sveltejs/kit';
import { resolve } from '$app/paths';
import { getLocale } from '$lib/paraglide/runtime.js';
import type { Composition } from '$lib/server/composition';
import { currentDocument, type LegalDocumentView } from '$lib/server/features/legal';
import { isLocale, publicLangOf, type Locale } from '$lib/shared/locale';

export type PublicLegalKind = 'terms' | 'privacy' | 'cookies' | 'aup';

/** El tipo de Paraglide solo lista los idiomas compilados; aquí se trabaja con los siete. */
function activeLocale(value: string): Locale {
	return isLocale(value) ? value : 'es';
}

export function legalPageOf(
	composition: Pick<Composition, 'legal' | 'clock'>,
	kind: PublicLegalKind
): { readonly document: LegalDocumentView; readonly bindingHref: string | null } {
	const locale = activeLocale(getLocale());
	const document = currentDocument(composition.legal, composition.clock.now(), kind, locale);
	if (document === undefined) error(404);
	// Fuera del español se avisa de qué texto vincula y se enlaza a él; `idioma=es` evita la redirección por preferencia.
	const href = locale === 'es' ? null : legalHrefOf(kind, 'es');
	return { document, bindingHref: href === null ? null : `${href}?idioma=es` };
}

/** Ruta pública del documento legal, o `null` si no tiene página propia (renuncia al desistimiento y declaración de edad). */
export function legalHrefOf(kind: string, locale: string = getLocale()): string | null {
	const lang = publicLangOf(locale);
	switch (kind) {
		case 'terms':
			return resolve('/(web)/(public)/[[lang=publicLocale]]/terminos', { lang });
		case 'privacy':
			return resolve('/(web)/(public)/[[lang=publicLocale]]/privacidad', { lang });
		case 'cookies':
			return resolve('/(web)/(public)/[[lang=publicLocale]]/cookies', { lang });
		case 'aup':
			return resolve('/(web)/(public)/[[lang=publicLocale]]/uso-aceptable', { lang });
		default:
			return null;
	}
}
