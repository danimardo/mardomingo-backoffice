// Qué idioma se guarda en una cuenta (data-model.md de la spec 007, «Reglas»).
import { isLocale, type Locale } from '$lib/shared/locale';

/**
 * El idioma a guardar, o `null` si no hay nada que guardar. Con un solo idioma activo nadie ha podido elegir: la cuenta
 * sigue «sin determinar» y toma el del navegador en su primer acceso cuando haya más.
 */
export function storableLocaleOf(
	enabled: readonly Locale[],
	value: string | null | undefined
): Locale | null {
	if (enabled.length < 2 || !isLocale(value)) return null;
	return enabled.includes(value) ? value : null;
}
