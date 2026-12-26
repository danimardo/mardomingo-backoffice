import { describe, expect, it } from 'vitest';
import { enabledLocales, messageLocaleOf } from './locales';

describe('idiomas compilados (ADR 0016)', () => {
	it('los compilados son los de `project.inlang/settings.json`', () => {
		expect(enabledLocales()).toEqual(['es', 'en', 'fr', 'de', 'it', 'pt', 'hi']);
	});

	it('un idioma sin mensajes compilados usa el de base', () => {
		expect(messageLocaleOf('en')).toBe('en');
		// @ts-expect-error hoy los siete están compilados: se prueba la reserva con un valor de fuera del tipo
		expect(messageLocaleOf('ja')).toBe('es');
	});
});
