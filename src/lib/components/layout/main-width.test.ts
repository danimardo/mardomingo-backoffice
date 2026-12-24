import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { mainWidthOf } from './main-width';

describe('mainWidthOf (RD-FR-22)', () => {
	it.each([
		['/admin', 'admin'],
		['/admin/apps/secretario', 'admin'],
		['/', 'home'],
		['/precios', 'narrow'],
		['/apps/secretario', 'narrow'],
		['/panel', 'default'],
		['/panel/apps', 'default'],
		['/login', 'default'],
		['/administracion', 'default'],
		['/precios-extra', 'default']
	] as const)('%s mide «%s»', (path, expected) => {
		expect(mainWidthOf(path)).toBe(expected);
	});

	it('el layout raíz aplica el ancho con data-width y fija 78, 62 y 56 rem', () => {
		const layout = readFileSync('src/routes/+layout.svelte', 'utf-8');

		// La ruta llega sin el prefijo de idioma de las páginas públicas (spec 007).
		expect(layout).toContain('unprefixedPathOf(page.url.pathname, page.params.lang)');
		expect(layout).toContain('data-width={mainWidthOf(path)}');
		expect(layout).toContain("main[data-width='admin']");
		expect(layout).toContain('78rem');
		expect(layout).toContain('62rem');
		expect(layout).toContain('56rem');
		expect(layout).toContain('width: min(100%, 60rem)');
	});
});
