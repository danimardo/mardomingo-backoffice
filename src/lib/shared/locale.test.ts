// Resolución del idioma, etiqueta de formato y reserva de contenido (contracts/locale.md; BE-FR-117, 118 y 120; ID-FR-003).
import { fc, test } from '@fast-check/vitest';
import { describe, expect, it } from 'vitest';
import {
	LOCALES,
	alternateLinksOf,
	formatTagOf,
	isLocale,
	isPrefixLocale,
	localizedPathOf,
	localizedText,
	preferredLocaleOf,
	publicLangOf,
	unprefixedPathOf,
	resolveLocale,
	type Locale,
	type ResolveLocaleInput,
	preferredRegionOf
} from './locale';

const ALL: readonly Locale[] = LOCALES;

function resolve(overrides: Partial<ResolveLocaleInput>): Locale {
	return resolveLocale({ enabled: ALL, surface: 'web', ...overrides });
}

describe('[BE-FR-117] resolveLocale en la web', () => {
	it.each([
		['es-AR', 'es'],
		['pt-BR,pt;q=0.9', 'pt'],
		['ca,es,en', 'es'],
		['ja', 'en'],
		['de;q=0,fr;q=0.5', 'fr'],
		['en;q=0.3, it;q=0.8', 'it'],
		['FR-ca', 'fr'],
		['*, hi;q=0.5', 'hi']
	])('navegador %s -> %s', (acceptLanguage, expected) => {
		expect(resolve({ acceptLanguage })).toBe(expected);
	});

	it.each([null, undefined, '', '*', '???', 'es;q=abc', 'es;q=2', 'es;x=1', 'de;q=0'])(
		'sin preferencia declarada (%s) sale inglés',
		(acceptLanguage) => {
			expect(resolve({ acceptLanguage })).toBe('en');
		}
	);

	it('la elección guardada manda sobre la cuenta y el navegador', () => {
		expect(resolve({ cookie: 'de', account: 'it', acceptLanguage: 'fr' })).toBe('de');
		expect(resolve({ account: 'it', acceptLanguage: 'fr' })).toBe('it');
	});

	it('un valor guardado no activo o desconocido se ignora', () => {
		const enabled: readonly Locale[] = ['es', 'en', 'fr'];
		expect(resolve({ enabled, cookie: 'de', account: 'xx', acceptLanguage: 'fr' })).toBe('fr');
	});

	it('con inglés sin activar la reserva es español', () => {
		expect(resolve({ enabled: ['es'], acceptLanguage: 'ja' })).toBe('es');
		expect(resolve({ enabled: ['es'] })).toBe('es');
		expect(resolve({ enabled: ['es'], cookie: 'en' })).toBe('es');
	});
});

describe('[BE-FR-117] resolveLocale en las demás superficies', () => {
	it('la administración es siempre español', () => {
		expect(resolve({ surface: 'admin', cookie: 'en', acceptLanguage: 'fr' })).toBe('es');
	});

	it('las páginas públicas sirven el prefijo activo y, sin él, español', () => {
		expect(resolve({ surface: 'public', pathLocale: 'de', cookie: 'fr' })).toBe('de');
		expect(resolve({ surface: 'public', cookie: 'fr' })).toBe('es');
		expect(resolve({ surface: 'public', pathLocale: 'ja' })).toBe('es');
	});

	it('[BE-FR-120] en la API: cabecera, después cuenta y, sin indicación, español', () => {
		expect(resolve({ surface: 'api', acceptLanguage: 'fr', account: 'de' })).toBe('fr');
		expect(resolve({ surface: 'api', account: 'de' })).toBe('de');
		expect(resolve({ surface: 'api', acceptLanguage: 'ja', account: 'de' })).toBe('en');
		expect(resolve({ surface: 'api' })).toBe('es');
		expect(resolve({ surface: 'api', cookie: 'de' })).toBe('es');
	});

	it('[BE-FR-119] en el correo solo cuenta el idioma de la cuenta', () => {
		expect(resolve({ surface: 'email', account: 'pt', acceptLanguage: 'fr' })).toBe('pt');
		expect(resolve({ surface: 'email', acceptLanguage: 'fr' })).toBe('es');
		expect(resolve({ surface: 'email', account: 'xx' })).toBe('es');
	});

	test.prop([
		fc.constantFrom('admin', 'public', 'web', 'api', 'email'),
		fc.subarray([...LOCALES]),
		fc.option(fc.string()),
		fc.option(fc.string()),
		fc.option(fc.string())
	])('siempre sale un idioma activo o español', (surface, enabled, cookie, account, header) => {
		const result = resolveLocale({
			enabled,
			surface,
			pathLocale: cookie,
			cookie,
			account,
			acceptLanguage: header
		});
		expect(result === 'es' || enabled.includes(result)).toBe(true);
	});
});

describe('[BE-FR-118] formatTagOf', () => {
	it.each<[Locale, string]>([
		['es', 'es-ES'],
		['en', 'en-GB'],
		['fr', 'fr-FR'],
		['de', 'de-DE'],
		['it', 'it-IT'],
		['pt', 'pt-PT'],
		['hi', 'hi-IN']
	])('%s sin región usa %s', (locale, expected) => {
		expect(formatTagOf(locale)).toBe(expected);
	});

	it('usa la región del navegador si coincide el idioma', () => {
		expect(formatTagOf('en', 'en-US,en;q=0.9')).toBe('en-US');
		expect(formatTagOf('es', 'es-ar')).toBe('es-AR');
		expect(formatTagOf('es', 'es-419')).toBe('es-419');
		expect(formatTagOf('en', 'fr-FR, en;q=0.5, en-in;q=0.4')).toBe('en-IN');
		expect(formatTagOf('pt', 'pt-Latn-BR')).toBe('pt-BR');
	});

	it('ignora la región de otro idioma o de una etiqueta descartada', () => {
		expect(formatTagOf('de', 'en-US')).toBe('de-DE');
		expect(formatTagOf('en', 'en-US;q=0')).toBe('en-GB');
		expect(formatTagOf('en', 'en-x-private')).toBe('en-GB');
		expect(formatTagOf('en', null)).toBe('en-GB');
	});
});

describe('[ID-FR-021] localizedText', () => {
	it('da el idioma pedido, después inglés y después español, y declara cuál es', () => {
		const translations = { en: 'Hello', fr: 'Bonjour' };
		expect(localizedText('Hola', translations, 'fr')).toEqual({ text: 'Bonjour', lang: 'fr' });
		expect(localizedText('Hola', translations, 'de')).toEqual({ text: 'Hello', lang: 'en' });
		expect(localizedText('Hola', translations, 'es')).toEqual({ text: 'Hola', lang: 'es' });
		expect(localizedText('Hola', { fr: 'Bonjour' }, 'de')).toEqual({ text: 'Hola', lang: 'es' });
		expect(localizedText('Hola', undefined, 'en')).toEqual({ text: 'Hola', lang: 'es' });
		expect(localizedText('Hola', { de: '' }, 'de')).toEqual({ text: 'Hola', lang: 'es' });
	});
});

describe('isLocale', () => {
	it('solo admite los siete idiomas', () => {
		expect(LOCALES.every(isLocale)).toBe(true);
		expect(isLocale('ja')).toBe(false);
		expect(isLocale(null)).toBe(false);
	});
});

describe('[BE-FR-118] direcciones por idioma', () => {
	it('solo tienen prefijo los idiomas activos distintos del español', () => {
		expect(isPrefixLocale('en', ['es', 'en'])).toBe(true);
		for (const value of ['es', 'ja', 'fr', '', undefined]) {
			expect(isPrefixLocale(value, ['es', 'en'])).toBe(false);
		}
	});

	it('el parámetro de los enlaces falta en español y con un valor desconocido', () => {
		expect(publicLangOf('de')).toBe('de');
		expect(publicLangOf('es')).toBeUndefined();
		expect(publicLangOf('ja')).toBeUndefined();
	});

	it.each([
		['/', 'es', '/'],
		['/', 'en', '/en'],
		['/precios', 'es', '/precios'],
		['/apps/secretario', 'fr', '/fr/apps/secretario']
	] as const)('%s en %s -> %s, y se puede deshacer', (path, locale, localized) => {
		expect(localizedPathOf(path, locale)).toBe(localized);
		expect(unprefixedPathOf(localized, publicLangOf(locale))).toBe(path);
	});

	it('sin el prefijo indicado la ruta no se toca', () => {
		expect(unprefixedPathOf('/entradas', 'en')).toBe('/entradas');
	});

	it('la preferencia declarada es la elección, la cuenta o el navegador; sin ninguna, no hay', () => {
		const enabled: readonly Locale[] = ['es', 'en', 'fr'];
		expect(preferredLocaleOf({ enabled })).toBeUndefined();
		expect(preferredLocaleOf({ enabled, acceptLanguage: '*' })).toBeUndefined();
		expect(preferredLocaleOf({ enabled, acceptLanguage: 'ja' })).toBe('en');
		expect(preferredLocaleOf({ enabled, account: 'fr', acceptLanguage: 'ja' })).toBe('fr');
		expect(preferredLocaleOf({ enabled, cookie: 'es', account: 'fr' })).toBe('es');
	});

	it('las referencias incluyen cada idioma activo y x-default solo con inglés', () => {
		expect(alternateLinksOf('https://x.test/', '/precios', ['es', 'en'])).toStrictEqual([
			{ hreflang: 'es', href: 'https://x.test/precios' },
			{ hreflang: 'en', href: 'https://x.test/en/precios' },
			{ hreflang: 'x-default', href: 'https://x.test/en/precios' }
		]);
		expect(alternateLinksOf('https://x.test', '/', ['es', 'fr'])).toStrictEqual([
			{ hreflang: 'es', href: 'https://x.test/' },
			{ hreflang: 'fr', href: 'https://x.test/fr' }
		]);
	});

	it('con un solo idioma no hay referencias', () => {
		expect(alternateLinksOf('https://x.test', '/precios', ['es'])).toStrictEqual([]);
	});
});

describe('ID-FR-018 · preferredRegionOf', () => {
	it.each([
		['en-US,en;q=0.9', 'US'],
		['en-in', 'IN'],
		['zh-Hant-HK', 'HK'],
		['es,es-MX;q=0.9', 'MX'],
		['es-419', '419'],
		['es,en-US;q=0.9', undefined],
		['es', undefined],
		['*', undefined],
		['', undefined],
		[null, undefined]
	])('«%s» → %s', (header, region) => {
		expect(preferredRegionOf(header)).toBe(region);
	});
});
