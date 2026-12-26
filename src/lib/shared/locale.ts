// Idioma de la web (contracts/locale.md; ADR 0016). Puro: lo usan cliente y servidor. Una sola precedencia para la web,
// la API y los correos, y una sola regla de reserva para el contenido escrito en administración.

/** Idiomas que admite el producto. Los activos son los de `project.inlang/settings.json`. */
export const LOCALES = Object.freeze(['es', 'en', 'fr', 'de', 'it', 'pt', 'hi'] as const);

export type Locale = (typeof LOCALES)[number];

/** Nombre de cada idioma en su propia lengua: no se traduce (ID-FR-004). */
export const LOCALE_NAMES: Readonly<Record<Locale, string>> = Object.freeze({
	es: 'Español',
	en: 'English',
	fr: 'Français',
	de: 'Deutsch',
	it: 'Italiano',
	pt: 'Português',
	hi: 'हिन्दी'
});

/** Idiomas con dirección propia (`/en/precios`): el español va sin prefijo. */
export type PrefixLocale = Exclude<Locale, 'es'>;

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

/** Primer idioma activo del navegador; si declara preferencia y ninguno está activo, inglés; sin preferencia, nada. */
function browserLocaleOf(
	enabled: readonly Locale[],
	acceptLanguage: string | null | undefined
): Locale | undefined {
	const tags = preferredTags(acceptLanguage);
	if (tags.length === 0) return undefined;
	const admitted = tags
		.map((tag) => activeOf(enabled, baseLanguageOf(tag)))
		.find((locale) => locale !== undefined);
	return admitted ?? fallbackOf(enabled);
}

function activeOf(
	enabled: readonly Locale[],
	value: string | null | undefined
): Locale | undefined {
	return isLocale(value) && enabled.includes(value) ? value : undefined;
}

function fallbackOf(enabled: readonly Locale[]): Locale {
	return enabled.includes('en') ? 'en' : 'es';
}

/**
 * Preferencia declarada en la web: elección guardada, cuenta o navegador. `undefined` si no hay ninguna (buscadores), y
 * entonces una dirección pública sin prefijo no se redirige.
 */
export function preferredLocaleOf(
	input: Pick<ResolveLocaleInput, 'enabled' | 'cookie' | 'account' | 'acceptLanguage'>
): Locale | undefined {
	return (
		activeOf(input.enabled, input.cookie) ??
		activeOf(input.enabled, input.account) ??
		browserLocaleOf(input.enabled, input.acceptLanguage)
	);
}

export function resolveLocale(input: ResolveLocaleInput): Locale {
	const { surface } = input;
	if (surface === 'admin') return 'es';

	if (surface === 'email') return activeOf(input.enabled, input.account) ?? 'es';
	// Una página pública sin prefijo se sirve en español; llevar a otra versión es cosa de la redirección.
	if (surface === 'public') return activeOf(input.enabled, input.pathLocale) ?? 'es';

	if (surface === 'api') {
		return (
			browserLocaleOf(input.enabled, input.acceptLanguage) ??
			activeOf(input.enabled, input.account) ??
			'es'
		);
	}
	return preferredLocaleOf(input) ?? fallbackOf(input.enabled);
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

/**
 * Región que declara el navegador, para la equivalencia de moneda (ID-FR-018): la de su primer idioma o, si no la lleva, la
 * de otra variante de ese mismo idioma. Nunca la de otro idioma de la lista.
 */
export function preferredRegionOf(acceptLanguage: string | null | undefined): string | undefined {
	const tags = preferredTags(acceptLanguage);
	const main = baseLanguageOf(tags[0] ?? '');
	for (const tag of tags) {
		if (baseLanguageOf(tag) !== main) continue;
		const region = REGION.exec(tag)?.[1];
		if (region !== undefined) return region.toUpperCase();
	}
	return undefined;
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

export function isPrefixLocale(value: unknown, enabled: readonly string[]): value is PrefixLocale {
	return isLocale(value) && value !== 'es' && enabled.includes(value);
}

/** Valor del parámetro `lang` de los enlaces a páginas públicas para la pantalla en `locale`. */
export function publicLangOf(locale: string): PrefixLocale | undefined {
	return isLocale(locale) && locale !== 'es' ? locale : undefined;
}

/** Dirección de una página pública (dada sin prefijo) en un idioma. */
export function localizedPathOf(path: string, locale: Locale): string {
	if (locale === 'es') return path;
	return path === '/' ? `/${locale}` : `/${locale}${path}`;
}

/** Quita el prefijo `lang` que la ruta ha reconocido. */
export function unprefixedPathOf(pathname: string, lang: string | undefined): string {
	if (lang === undefined) return pathname;
	const prefix = `/${lang}`;
	if (pathname === prefix) return '/';
	return pathname.startsWith(`${prefix}/`) ? pathname.slice(prefix.length) : pathname;
}

export interface AlternateLink {
	readonly hreflang: Locale | 'x-default';
	readonly href: string;
}

/**
 * Versiones de una página pública (ID-FR-012): una por idioma activo y `x-default`, la inglesa, si está activa. Con un solo
 * idioma no hay versiones que declarar.
 */
export function alternateLinksOf(
	webBaseUrl: string,
	path: string,
	enabled: readonly Locale[]
): AlternateLink[] {
	if (enabled.length < 2) return [];
	const base = webBaseUrl.replace(/\/$/, '');
	const hrefOf = (locale: Locale): string => `${base}${localizedPathOf(path, locale)}`;
	const links: AlternateLink[] = enabled.map((locale) => ({
		hreflang: locale,
		href: hrefOf(locale)
	}));
	if (enabled.includes('en')) links.push({ hreflang: 'x-default', href: hrefOf('en') });
	return links;
}
