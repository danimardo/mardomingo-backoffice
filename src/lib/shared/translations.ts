// Contenido escrito en administración con un valor por idioma (spec 007, ID-FR-021). El español vive en su columna; el resto, en
// la columna JSON `translations` de cada tabla. Puro: lo usan las funcionalidades y los formularios del panel.
import { LOCALES, localizedText, type Locale } from './locale';

/** Idiomas que se guardan en `translations`: todos menos el español. */
export type TranslationLocale = Exclude<Locale, 'es'>;

export const TRANSLATION_LOCALES: readonly TranslationLocale[] = Object.freeze(
	LOCALES.filter((locale): locale is TranslationLocale => locale !== 'es')
);

export type Translations<F extends string = string> = Readonly<
	Partial<Record<Locale, Readonly<Partial<Record<F, string | undefined>>> | undefined>>
>;

export interface TranslatedText {
	readonly text: string;
	/** Idioma real del texto solo cuando no es el pedido, para marcarlo con `lang` (ID-FR-005). */
	readonly lang: Locale | undefined;
}

/** Un campo en el idioma pedido, con la reserva inglés y después español. */
export function translatedField<F extends string>(
	spanish: string,
	translations: Translations<F>,
	field: F,
	requested: Locale
): TranslatedText {
	const byLocale: Partial<Record<Locale, string>> = {};
	for (const locale of TRANSLATION_LOCALES) {
		const text = translations[locale]?.[field];
		if (text !== undefined) byLocale[locale] = text;
	}
	const resolved = localizedText(spanish, byLocale, requested);
	return { text: resolved.text, lang: resolved.lang === requested ? undefined : resolved.lang };
}

/** Nombre del campo de un formulario de traducciones: `tr.<idioma>.<campo>`. */
export function translationInputName(locale: TranslationLocale, field: string): string {
	return `tr.${locale}.${field}`;
}

/** Lo escrito en un formulario de traducciones, sin los campos vacíos: los textos vacíos no se guardan. */
export function translationsFromForm(
	form: FormData,
	fields: readonly string[]
): Record<string, Record<string, string>> {
	const result: Record<string, Record<string, string>> = {};
	for (const locale of TRANSLATION_LOCALES) {
		const texts: Record<string, string> = {};
		for (const field of fields) {
			const value = form.get(translationInputName(locale, field));
			if (typeof value === 'string' && value.trim() !== '') texts[field] = value.trim();
		}
		if (Object.keys(texts).length > 0) result[locale] = texts;
	}
	return result;
}
