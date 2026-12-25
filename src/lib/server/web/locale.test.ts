// Paso de idioma en las páginas públicas (contracts/locale.md; BE-FR-118; ID-FR-011), con idiomas activos inyectados.
import { isRedirect } from '@sveltejs/kit';
import { describe, expect, it, vi } from 'vitest';
import { createInMemoryCookies } from '../../../../tests/builders/request-event';

vi.mock('$app/server', () => ({ getRequestEvent: () => ({ locals: {} }) }));
vi.mock('$lib/paraglide/runtime.js', async (importOriginal) => ({
	...(await importOriginal<typeof import('$lib/paraglide/runtime.js')>()),
	locales: ['es', 'en', 'fr']
}));

const { languageTargetOf, localeHintOf, localeStep } = await import('./locale');

interface Options {
	readonly headers?: Record<string, string>;
	readonly cookie?: string;
	readonly lang?: string;
	readonly routeId?: string;
	readonly method?: string;
	readonly isDataRequest?: boolean;
}

const PRICES = '/(web)/(public)/[[lang=publicLocale]]/precios';

async function run(
	path: string,
	options: Options = {}
): Promise<{ response: Response; locals: object }> {
	const url = new URL(path, 'https://example.test');
	const event = {
		url,
		request: new Request(url, {
			method: options.method ?? 'GET',
			headers: options.headers ?? {}
		}),
		route: { id: options.routeId ?? PRICES },
		params: options.lang === undefined ? {} : { lang: options.lang },
		locals: {},
		cookies: { get: () => options.cookie },
		isDataRequest: options.isDataRequest ?? false
	};
	// `RequestEvent` completo exige el `tracing` de SvelteKit: se invoca sin aserciones y se comprueba la respuesta.
	const response: unknown = await Reflect.apply(localeStep, undefined, [
		{ event, resolve: () => new Response('página') }
	]);
	if (!(response instanceof Response)) throw new TypeError('se esperaba una Response');
	return { response, locals: event.locals };
}

describe('[BE-FR-118] redirección de una dirección sin prefijo', () => {
	it('un navegador en francés llega a la versión francesa, con la query', async () => {
		const { response } = await run('/precios?a=1', { headers: { 'accept-language': 'fr-FR' } });
		expect(response.status).toBe(303);
		expect(response.headers.get('location')).toBe('/fr/precios?a=1');
		expect(response.headers.get('vary')).toBe('Accept-Language, Cookie');
		expect(response.headers.get('cache-control')).toBe('private');
	});

	it('la portada en japonés lleva a /en y la elección guardada manda', async () => {
		const home = '/(web)/(public)/[[lang=publicLocale]]';
		const japanese = await run('/', { routeId: home, headers: { 'accept-language': 'ja' } });
		expect(japanese.response.headers.get('location')).toBe('/en');
		const chosen = await run('/precios', { cookie: 'en', headers: { 'accept-language': 'fr' } });
		expect(chosen.response.headers.get('location')).toBe('/en/precios');
	});

	it.each([
		['sin preferencia (buscadores)', {}],
		['en español', { headers: { 'accept-language': 'es-AR' } }],
		['con español elegido', { cookie: 'es', headers: { 'accept-language': 'fr' } }]
	])('%s no redirige y se sirve en español', async (_, options) => {
		const { response, locals } = await run('/precios', options);
		expect(response.status).toBe(200);
		expect(locals).toMatchObject({ locale: 'es' });
	});

	it('el prefijo manda sobre la elección y el navegador', async () => {
		const { response, locals } = await run('/en/precios', {
			lang: 'en',
			cookie: 'fr',
			headers: { 'accept-language': 'es-ES,en-US;q=0.5' }
		});
		expect(response.status).toBe(200);
		expect(locals).toMatchObject({ locale: 'en', formatTag: 'en-US' });
	});

	it('un envío de formulario y las demás rutas no redirigen', async () => {
		const headers = { 'accept-language': 'fr' };
		expect((await run('/precios', { method: 'POST', headers })).response.status).toBe(200);
		const panel = await run('/panel', { routeId: '/(web)/panel', headers });
		expect(panel.response.status).toBe(200);
		expect(panel.locals).toMatchObject({ locale: 'fr' });
	});

	it('el enlace al español vinculante no vuelve a redirigirse', async () => {
		const { response, locals } = await run('/terminos?idioma=es', {
			cookie: 'fr',
			headers: { 'accept-language': 'fr' }
		});
		expect(response.status).toBe(200);
		expect(locals).toMatchObject({ locale: 'es' });
	});

	it('una petición de datos se redirige con el mecanismo de SvelteKit', async () => {
		const attempt = run('/precios', {
			isDataRequest: true,
			headers: { 'accept-language': 'fr' }
		});
		await expect(attempt).rejects.toSatisfy(
			(cause) => isRedirect(cause) && cause.location === '/fr/precios'
		);
	});
});

describe('[BE-FR-119] lo que pide el navegador al iniciar sesión', () => {
	const hintOf = (path: string, cookie: string | undefined, header: string | null): unknown => {
		const url = new URL(path, 'https://example.test');
		return localeHintOf({
			url,
			request: new Request(url, {
				headers: header === null ? {} : { 'accept-language': header }
			}),
			cookies: createInMemoryCookies(cookie === undefined ? {} : { mm_locale: cookie })
		});
	};

	it('la elección guardada manda y, si no, la cabecera', () => {
		expect(hintOf('/login', 'fr', 'en')).toBe('fr');
		expect(hintOf('/login', undefined, 'en-US')).toBe('en');
		expect(hintOf('/login', undefined, null)).toBeUndefined();
	});

	it('la API no lee cookies', () => {
		expect(hintOf('/api/v1/auth/login', 'fr', 'en')).toBe('en');
		expect(hintOf('/api/v1/auth/login', 'fr', null)).toBeUndefined();
	});
});

describe('adónde vuelve el selector de idioma (ID-FR-004)', () => {
	it.each([
		['/', 'en', '/en'],
		['/en', 'es', '/'],
		['/precios', 'en', '/en/precios'],
		['/en/precios?x=1', 'es', '/precios?x=1'],
		['/apps/secretario', 'en', '/en/apps/secretario'],
		['/terminos?idioma=es', 'en', '/en/terminos'],
		['/panel/movimientos?app=a', 'en', '/panel/movimientos?app=a'],
		['/login?redirectTo=%2Fpanel', 'es', '/login?redirectTo=%2Fpanel'],
		['https://ejemplo.invalid/', 'en', '/en'],
		['//ejemplo.invalid/precios', 'en', '/en'],
		['/.//ejemplo.invalid', 'en', '/']
	] as const)('de %s en %s a %s', (from, locale, expected) => {
		expect(languageTargetOf(from, locale)).toBe(expected);
	});
});
