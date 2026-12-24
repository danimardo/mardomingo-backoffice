// SEO mínimo de seguridad (docs/ui, UX.md §33 y kit SEO/AEO/GEO): qué rutas son privadas y no deben indexarse, y el
// contenido de `robots.txt` y de `sitemap.xml`. Funciones puras. `robots.txt` NO es una barrera de seguridad: lo privado
// lo protege la autenticación; esto solo evita que los buscadores lo rastreen o lo indexen.

import { alternateLinksOf, localizedPathOf, type Locale } from '$lib/shared/locale';

/** Prefijos de ruta privados o sin valor para un buscador: el panel, la administración, la API y las pantallas de cuenta. */
export const PRIVATE_PREFIXES: readonly string[] = Object.freeze([
	'/panel',
	'/admin',
	'/api',
	'/login',
	'/logout',
	'/registro',
	'/recuperar',
	'/verificar',
	'/email',
	'/invitacion',
	'/cuenta-borrada',
	'/client-errors'
]);

/** Páginas públicas indexables (la misma lista que cubre `tests/http/public-cookies.test.ts`, sin fichas de app). */
export const PUBLIC_PATHS: readonly string[] = Object.freeze([
	'/',
	'/precios',
	'/terminos',
	'/privacidad',
	'/cookies',
	'/uso-aceptable'
]);

/** ¿La ruta es el prefijo o cuelga de él? (`/admin` y `/admin/x` sí; `/administrar` no.) */
export function isPrivatePath(pathname: string): boolean {
	return PRIVATE_PREFIXES.some(
		(prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
	);
}

/** Valor de `X-Robots-Tag` de una ruta, o `null` si se puede indexar. */
export function robotsTagOf(pathname: string): string | null {
	return isPrivatePath(pathname) ? 'noindex, nofollow' : null;
}

/** `robots.txt`: permite lo público, bloquea lo privado y anuncia el sitemap con la URL absoluta. */
export function robotsTxtOf(webBaseUrl: string): string {
	const base = webBaseUrl.replace(/\/$/, '');
	return [
		'User-agent: *',
		...PRIVATE_PREFIXES.map((prefix) => `Disallow: ${prefix}`),
		'',
		`Sitemap: ${base}/sitemap.xml`,
		''
	].join('\n');
}

/**
 * `sitemap.xml` con las páginas públicas canónicas (sin `lastmod`: no hay una fecha de cambio real que declarar). Con
 * varios idiomas activos, una entrada por página e idioma, con sus alternativas (ID-FR-012).
 */
export function sitemapXmlOf(webBaseUrl: string, enabled: readonly Locale[]): string {
	const base = webBaseUrl.replace(/\/$/, '');
	const urls = PUBLIC_PATHS.flatMap((path) => {
		const links = alternateLinksOf(base, path, enabled);
		if (links.length === 0) return [`  <url><loc>${base}${path}</loc></url>`];
		const alternates = links
			.map(
				(link) => `<xhtml:link rel="alternate" hreflang="${link.hreflang}" href="${link.href}"/>`
			)
			.join('');
		return enabled.map(
			(locale) => `  <url><loc>${base}${localizedPathOf(path, locale)}</loc>${alternates}</url>`
		);
	});
	const xhtml = enabled.length < 2 ? '' : ' xmlns:xhtml="http://www.w3.org/1999/xhtml"';
	return [
		'<?xml version="1.0" encoding="UTF-8"?>',
		`<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"${xhtml}>`,
		...urls,
		'</urlset>',
		''
	].join('\n');
}
