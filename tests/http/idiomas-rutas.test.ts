// Direcciones públicas por idioma contra el build (spec 007, BE-FR-117 y 118; ID-FR-010 a 013): con español e inglés, las
// rutas sin prefijo sirven el español y llevan a su versión a quien prefiere otro idioma; las de acceso no cambian.
import { describe, expect, inject, it } from 'vitest';
import { send } from './client';

const baseUrl = inject('httpBaseUrl');
const host = `localhost:${new URL(baseUrl).port}`;

const PUBLIC_PAGES = [
	'/',
	'/precios',
	'/apps/secretario',
	'/terminos',
	'/privacidad',
	'/cookies',
	'/uso-aceptable'
] as const;

function get(path: string, language = 'es') {
	return send(baseUrl, path, {
		host,
		headers: { accept: 'text/html', 'accept-language': language }
	});
}

const prefixed = (prefix: string, path: string) => `/${prefix}${path === '/' ? '' : path}`;

describe.each(PUBLIC_PAGES)('[BE-FR-118] %s en dos idiomas', (path) => {
	it.each(['es', 'ca, es;q=0.9, en;q=0.8', ''])(
		'con el navegador en «%s» responde 200 en español y declara sus versiones',
		async (language) => {
			const result = await get(path, language);

			expect(result.status).toBe(200);
			expect(result.text).toContain('<html lang="es"');
			expect(result.text).toContain('hreflang="en"');
			expect(result.text).toContain('hreflang="x-default"');
			expect(result.headers['content-security-policy']).toContain("default-src 'self'");
			expect(result.headers['x-robots-tag']).toBeUndefined();
			expect(result.headers['set-cookie']).toBeUndefined();
		}
	);

	it.each(['en-US', 'ja', 'fr'])('con el navegador en %s lleva a la inglesa', async (language) => {
		const result = await get(path, language);

		expect(result.status).toBe(303);
		expect(result.headers['location']).toBe(prefixed('en', path));
		expect(result.headers['vary']).toBe('Accept-Language, Cookie');
	});

	it('la inglesa se sirve en inglés a cualquiera, sin cookies', async () => {
		const result = await get(prefixed('en', path), 'es');

		expect(result.status).toBe(200);
		expect(result.text).toContain('<html lang="en"');
		expect(result.headers['set-cookie']).toBeUndefined();
	});

	it.each(['fr', 'ja', 'es'])('no existe con el prefijo %s', async (prefix) => {
		const result = await get(prefixed(prefix, path), prefix);

		expect(result.status).toBe(404);
	});
});

describe('[BE-FR-118] enlaces y direcciones que no cambian', () => {
	it('el marco enlaza las páginas públicas del idioma de la pantalla', async () => {
		const spanish = await get('/login');
		const english = await get('/login', 'en');

		for (const path of ['precios', 'terminos', 'privacidad', 'cookies', 'uso-aceptable']) {
			expect(spanish.text).toMatch(new RegExp(`href="(?:\\./|/)${path}"`));
			expect(english.text).toMatch(new RegExp(`href="(?:\\./|/)en/${path}"`));
		}
	});

	it.each(['/login', '/registro', '/recuperar', '/preferencias'])(
		'%s responde igual y no admite prefijo',
		async (path) => {
			expect((await get(path, 'en')).status).toBe(200);
			expect((await get(`/en${path}`, 'en')).status).toBe(404);
		}
	);

	it('el mapa del sitio declara las alternativas', async () => {
		const result = await send(baseUrl, '/sitemap.xml', { host });

		expect(result.text).toContain('/en/precios</loc>');
		expect(result.text).toContain('hreflang="en"');
	});

	it('la tabla de cookies incluye la de idioma', async () => {
		expect((await get('/cookies')).text).toContain('mm_locale');
	});
});
