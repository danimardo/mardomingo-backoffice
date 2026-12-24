// Parámetro `[[lang=publicLocale]]` (ADR 0016; BE-FR-118), con idiomas activos inyectados.
import { describe, expect, it, vi } from 'vitest';

vi.mock('$lib/paraglide/runtime.js', async (importOriginal) => ({
	...(await importOriginal<typeof import('$lib/paraglide/runtime.js')>()),
	locales: ['es', 'en', 'fr']
}));

const { match } = await import('./publicLocale');

describe('[BE-FR-118] parámetro de idioma de las páginas públicas', () => {
	it.each(['en', 'fr'])('casa con el idioma activo %s', (param) => {
		expect(match(param)).toBe(true);
	});

	it.each(['es', 'de', 'ja', 'EN', 'precios', ''])('no casa con «%s»', (param) => {
		expect(match(param)).toBe(false);
	});
});
