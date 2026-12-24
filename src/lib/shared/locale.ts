// Idioma de la web (contracts/locale.md; ADR 0016). Puro: lo usan cliente y servidor. Una sola precedencia para la web,
// la API y los correos, y una sola regla de reserva para el contenido escrito en administración.

/** Idiomas que admite el producto. Los activos son los de `project.inlang/settings.json`. */
export const LOCALES = Object.freeze(['es', 'en', 'fr', 'de', 'it', 'pt', 'hi'] as const);

export type Locale = (typeof LOCALES)[number];

export type LocaleSurface = 'admin' | 'public' | 'web' | 'api' | 'email';

export interface ResolveLocaleInput {
	/** Idiomas activos; un valor que no esté aquí se ignora. El español cuenta siempre. */
	readonly enabled: readonly Locale[];
	readonly surface: LocaleSurface;
	/** Prefijo de la dirección (solo páginas públicas). */
	readonly pathLocale?: string | null | undefined;
	/** Elección guardada en el navegador (`mm_locale`). */
	readonly cookie?: string | null | undefined;
	/** Idioma de la cuenta (o de la invitación). */
	readonly account?: string | null | undefined;
	readonly acceptLanguage?: string | null | undefined;
}

const DEFAULT_FORMAT_TAGS: Readonly<Record<Locale, string>> = Object.freeze({
	es: 'es-ES',
	en: 'en-GB',
	fr: 'fr-FR',
	de: 'de-DE',
	it: 'it-IT',
	pt: 'pt-PT',
	hi: 'hi-IN'
});

const LANGUAGE_TAG = /^[a-z]{1,8}(-[a-z0-9]{1,8})*$/i;
const QUALITY = /^q=(0(\.\d{0,3})?|1(\.0{0,3})?)$/i;
/** Región de una etiqueta: tras el idioma y la escritura opcional, dos letras o tres cifras. */
const REGION = /^[a-z]{1,8}(?:-[a-z]{4})?-([a-z]{2}|\d{3})(?:-|$)/i;

/** Etiqueta de formato de la administración, que se muestra siempre en español (ID-FR-002). */
export const ADMIN_FORMAT_TAG = DEFAULT_FORMAT_TAGS.es;

export function isLocale(value: unknown): value is Locale {
	return LOCALES.some((locale) => locale === value);
}

/** Etiquetas válidas de `Accept-Language`, de más a menos preferidas; sin `*`, sin `q=0` y sin las mal formadas. */
function preferredTags(header: string | null | undefined): string[] {
	const found: { tag: string; quality: number }[] = [];
	for (const part of (header ?? '').split(',')) {
		const [tag = '', ...parameters] = part.split(';').map((piece) => piece.trim());
		if (!LANGUAGE_TAG.test(tag)) continue;
		let quality = 1;
		if (parameters.length > 0) {
			const match = QUALITY.exec(parameters.join(';'));
			if (match === null) continue;
			quality = Number(match[1]);
		}
		if (quality > 0) found.push({ tag, quality });
	}
	// `sort` es estable: con la misma calidad se conserva el orden de la cabecera.
	return found.sort((a, b) => b.quality - a.quality).map((item) => item.tag);
}

function baseLanguageOf(tag: string): string {
	return tag.split('-', 1).join('').toLowerCase();
}

export function resolveLocale(input: ResolveLocaleInput): Locale {
	const { surface } = input;
	if (surface === 'admin') return 'es';

	const active = (value: string | null | undefined): Locale | undefined =>
		isLocale(value) && input.enabled.includes(value) ? value : undefined;

	if (surface === 'email') return active(input.account) ?? 'es';
	// Una página pública sin prefijo se sirve en español; llevar a otra versión es cosa de la redirección.
	if (surface === 'public') return active(input.pathLocale) ?? 'es';

	const fallback: Locale = input.enabled.includes('en') ? 'en' : 'es';
	const tags = preferredTags(input.acceptLanguage);
	const browser =
		tags.length === 0
			? undefined
			: (tags.map((tag) => active(baseLanguageOf(tag))).find((locale) => locale !== undefined) ??
				fallback);

	if (surface === 'api') return browser ?? active(input.account) ?? 'es';
	return active(input.cookie) ?? active(input.account) ?? browser ?? fallback;
}

/** Etiqueta BCP 47 para formatear: `idioma-región` del navegador si el idioma coincide; si no, la del idioma. */
export function formatTagOf(locale: Locale, acceptLanguage?: string | null): string {
	for (const tag of preferredTags(acceptLanguage)) {
		if (baseLanguageOf(tag) !== locale) continue;
		const region = REGION.exec(tag)?.[1];
		if (region !== undefined) return `${locale}-${region.toUpperCase()}`;
	}
	return DEFAULT_FORMAT_TAGS[locale];
}

export interface LocalizedText {
	readonly text: string;
	/** Idioma real del texto, para marcarlo cuando difiere del de la página. */
	readonly lang: Locale;
}

/** Reserva del contenido de administración: idioma pedido → inglés → español (siempre presente). */
export function localizedText(
	spanish: string,
	translations: Readonly<Partial<Record<Locale, string | undefined>>> | undefined,
	requested: Locale
): LocalizedText {
	const candidates: readonly Locale[] = requested === 'es' ? [] : [requested, 'en'];
	for (const lang of candidates) {
		const text = translations?.[lang];
		if (text !== undefined && text !== '') return { text, lang };
	}
	return { text: spanish, lang: 'es' };
}
