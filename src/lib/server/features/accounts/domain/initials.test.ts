import { describe, expect, it } from 'vitest';
import { initialsOf } from './initials';

describe('iniciales del avatar [BE-FR-130]', () => {
	it.each([
		['ana.lopez@ejemplo.es', 'AL'],
		['ana_maria-lopez@ejemplo.es', 'AM'],
		['ana+pruebas@ejemplo.es', 'AP'],
		['ana@ejemplo.es', 'A'],
		['..ana..@ejemplo.es', 'A'],
		['ñoño.álvarez@ejemplo.es', 'ÑÁ'],
		['_@ejemplo.es', '?']
	])('%s → %s', (email, initials) => {
		expect(initialsOf(email)).toBe(initials);
	});
});
