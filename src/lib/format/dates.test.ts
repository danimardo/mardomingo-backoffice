// Fechas de presentación en español y en la hora de Madrid, con verano e invierno.
import { describe, expect, it } from 'vitest';
import { formatDate, formatDateTime, formatLastValidDay } from './dates';

describe('fechas para mostrar', () => {
	it('escribe día, mes y año en la hora de Madrid', () => {
		expect(formatDate('2026-12-31T23:30:00.000Z', 'es-ES')).toBe('01/01/2027');
		expect(formatDateTime('2026-07-01T10:05:00.000Z', 'es-ES')).toBe('01/07/2026, 12:05');
		expect(formatDateTime('2026-12-22T10:05:00.000Z', 'es-ES')).toBe('22/12/2026, 11:05');
	});
});

describe('último día válido de una caducidad', () => {
	it('en la medianoche de Madrid muestra el día que cierra, en verano y en invierno', () => {
		expect(formatLastValidDay('2026-06-30T22:00:00.000Z', 'es-ES')).toBe('30/06/2026');
		expect(formatLastValidDay('2026-12-31T23:00:00.000Z', 'es-ES')).toBe('31/12/2026');
	});

	it('un instante que no es medianoche conserva su día', () => {
		expect(formatLastValidDay('2026-06-30T22:00:01.000Z', 'es-ES')).toBe('01/07/2026');
		expect(formatLastValidDay('2026-07-01T10:00:00.000Z', 'es-ES')).toBe('01/07/2026');
		expect(formatLastValidDay('2026-06-30T21:59:59.000Z', 'es-ES')).toBe('30/06/2026');
	});
});

describe('[ID-FR-006] fechas según el idioma', () => {
	const INSTANT = '2026-07-01T10:05:00.000Z';

	it.each([
		['es-ES', '01/07/2026', '01/07/2026, 12:05'],
		['en-GB', '01/07/2026', '01/07/2026, 12:05'],
		['en-US', '07/01/2026', '07/01/2026, 12:05 PM'],
		['de-DE', '01.07.2026', '01.07.2026, 12:05'],
		['hi-IN', '01/07/2026', '01/07/2026, 12:05 pm']
	])('%s', (tag, date, dateTime) => {
		expect(formatDate(INSTANT, tag)).toBe(date);
		// Los espacios finos y no separables de CLDR no son parte de lo que se comprueba.
		expect(formatDateTime(INSTANT, tag).replace(/\s/g, ' ')).toBe(dateTime);
	});
});
