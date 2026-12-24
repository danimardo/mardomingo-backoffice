import { describe, expect, it } from 'vitest';
import { isPrivatePath, PUBLIC_PATHS, robotsTagOf, robotsTxtOf, sitemapXmlOf } from './seo';

describe('rutas privadas', () => {
	it.each([
		'/panel',
		'/panel/comprar',
		'/admin',
		'/admin/usuarios/x',
		'/api/v1/me',
		'/login',
		'/registro'
	])('%s no se indexa', (path) => {
		expect(isPrivatePath(path)).toBe(true);
		expect(robotsTagOf(path)).toBe('noindex, nofollow');
	});

	it.each(['/', '/precios', '/terminos', '/apps/secretario', '/administrar', '/panelista'])(
		'%s se puede indexar',
		(path) => {
			expect(isPrivatePath(path)).toBe(false);
			expect(robotsTagOf(path)).toBeNull();
		}
	);
});

describe('robots.txt', () => {
	const text = robotsTxtOf('https://backend.mardomingo.com/');

	it('bloquea el panel, la administración y la API', () => {
		for (const prefix of ['/panel', '/admin', '/api'])
			expect(text).toContain(`Disallow: ${prefix}\n`);
	});

	it('no bloquea lo público y anuncia el sitemap absoluto', () => {
		expect(text).not.toMatch(/Disallow: \/(precios|terminos)?\n/);
		expect(text).toContain('Sitemap: https://backend.mardomingo.com/sitemap.xml');
	});
});

describe('sitemap.xml', () => {
	const xml = sitemapXmlOf('https://backend.mardomingo.com', ['es']);

	it('lista solo las páginas públicas, con URL absoluta', () => {
		for (const path of PUBLIC_PATHS)
			expect(xml).toContain(`<loc>https://backend.mardomingo.com${path}</loc>`);
		expect(xml).not.toContain('/panel');
		expect(xml).not.toContain('/admin');
	});
});

describe('[BE-FR-118] sitemap.xml con varios idiomas', () => {
	const xml = sitemapXmlOf('https://backend.mardomingo.com', ['es', 'en', 'fr']);

	it('tiene una entrada por página e idioma activo', () => {
		for (const url of ['/precios', '/en/precios', '/fr/precios', '/en', '/fr/uso-aceptable'])
			expect(xml).toContain(`<loc>https://backend.mardomingo.com${url}</loc>`);
		expect(xml.match(/<url>/g)).toHaveLength(PUBLIC_PATHS.length * 3);
		expect(xml).not.toContain('/de/');
	});

	it('cada entrada lleva sus alternativas y x-default', () => {
		expect(xml).toContain('xmlns:xhtml="http://www.w3.org/1999/xhtml"');
		expect(xml).toContain(
			'<xhtml:link rel="alternate" hreflang="fr" href="https://backend.mardomingo.com/fr/precios"/>'
		);
		expect(xml).toContain(
			'<xhtml:link rel="alternate" hreflang="x-default" href="https://backend.mardomingo.com/en/precios"/>'
		);
	});

	it('con solo español no cambia: sin alternativas', () => {
		expect(sitemapXmlOf('https://backend.mardomingo.com', ['es'])).not.toContain('xhtml');
	});
});
