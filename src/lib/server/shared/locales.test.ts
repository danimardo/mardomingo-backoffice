import { describe, expect, it } from 'vitest';
import { enabledLocales, messageLocaleOf } from './locales';

describe('idiomas compilados (ADR 0016)', () => {
	it('los compilados son español e inglés', () => {
		expect(enabledLocales()).toEqual(['es', 'en']);
	});

	it('un idioma sin mensajes compilados usa el de base', () => {
		expect(messageLocaleOf('en')).toBe('en');
		expect(messageLocaleOf('fr')).toBe('es');
	});
});
