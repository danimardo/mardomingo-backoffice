// Rangos de fechas de las estadísticas (BE-FR-114).
import { describe, expect, it } from 'vitest';
import { daysOfRange, rangePresets } from './date-ranges';
import { toCivilDate } from './time';

describe('rangePresets', () => {
	it('da los últimos 7, 30 y 90 días, este mes y el anterior, con hoy incluido', () => {
		expect(rangePresets(toCivilDate('2026-03-10'))).toStrictEqual([
			{ key: 'last7', desde: '2026-03-04', hasta: '2026-03-10' },
			{ key: 'last30', desde: '2026-02-09', hasta: '2026-03-10' },
			{ key: 'last90', desde: '2025-12-11', hasta: '2026-03-10' },
			{ key: 'thisMonth', desde: '2026-03-01', hasta: '2026-03-10' },
			{ key: 'previousMonth', desde: '2026-02-01', hasta: '2026-02-28' }
		]);
	});
});

describe('daysOfRange', () => {
	it('lista cada día del rango', () => {
		expect(daysOfRange(toCivilDate('2026-02-27'), toCivilDate('2026-03-01'))).toStrictEqual([
			'2026-02-27',
			'2026-02-28',
			'2026-03-01'
		]);
	});

	it('un rango demasiado largo no se rellena', () => {
		expect(daysOfRange(toCivilDate('2024-01-01'), toCivilDate('2026-01-01'))).toBeNull();
	});
});
