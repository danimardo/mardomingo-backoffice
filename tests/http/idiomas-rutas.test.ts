// Direcciones públicas por idioma contra el build, con solo español activo (spec 007, BE-FR-118; ID-FR-010, 013 y 029):
// las rutas sin prefijo responden como antes, no hay variantes por idioma y las de acceso no cambian.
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

describe.each(PUBLIC_PAGES)('[BE-FR-118] %s con un solo idioma', (path) => {
	it.each(['es', 'fr', 'en-US', 'ja'])(
		'con el navegador en %s responde 200 en español, sin redirigir ni declarar versiones',
		async (language) => {
			const result = await get(path, language);

			expect(result.status).toBe(200);
			expect(result.headers['location']).toBeUndefined();
			expect(result.text).toContain('<html lang="es"');
			expect(result.text).not.toMatch(/hreflang=|rel="canonical"/);
			expect(result.headers['content-security-policy']).toContain("default-src 'self'");
			expect(result.headers['x-robots-tag']).toBeUndefined();
			expect(result.headers['set-cookie']).toBeUndefined();
		}
	);

	it.each(['en', 'ja'])('no existe con el prefijo %s', async (prefix) => {
		const result = await get(`/${prefix}${path === '/' ? '' : path}`, prefix);

		expect(result.status).toBe(404);
	});
});

describe('[BE-FR-118] enlaces y direcciones que no cambian', () => {
	it('el marco sigue enlazando las páginas públicas sin prefijo', async () => {
		const result = await get('/login');

		for (const path of ['precios', 'terminos', 'privacidad', 'cookies', 'uso-aceptable'])
			expect(result.text).toMatch(new RegExp(`href="(?:\\./|/)${path}"`));
	});

	it.each(['/login', '/registro', '/recuperar', '/preferencias'])(
		'%s responde igual y no admite prefijo',
		async (path) => {
			expect((await get(path, 'en')).status).toBe(200);
			expect((await get(`/en${path}`, 'en')).status).toBe(404);
		}
	);

	it('el mapa del sitio no declara alternativas', async () => {
		const result = await send(baseUrl, '/sitemap.xml', { host });

		expect(result.text).toContain('/precios</loc>');
		expect(result.text).not.toContain('xhtml');
	});
});
