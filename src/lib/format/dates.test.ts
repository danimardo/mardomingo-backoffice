// Fechas de presentación en español y en la hora de Madrid, con verano e invierno.
import { describe, expect, it } from 'vitest';
import { formatDate, formatDateTime } from './dates';

describe('fechas para mostrar', () => {
	it('escribe día, mes y año en la hora de Madrid', () => {
		expect(formatDate('2026-12-31T23:30:00.000Z')).toBe('01/01/2027');
		expect(formatDateTime('2026-07-01T10:05:00.000Z')).toBe('01/07/2026, 12:05');
		expect(formatDateTime('2026-12-22T10:05:00.000Z')).toBe('22/12/2026, 11:05');
	});
});
