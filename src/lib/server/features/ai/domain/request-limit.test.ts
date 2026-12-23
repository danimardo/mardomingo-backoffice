// Máximo de cargo de una petición (BE-FR-106; LC-FR-05 a 07): comparar la estimación y recortar el cargo.
import { describe, expect, it } from 'vitest';
import { applyRequestLimit, exceedsRequestLimit } from './request-limit';

describe('exceedsRequestLimit', () => {
	it('sin máximo nunca supera nada', () => {
		expect(exceedsRequestLimit(50, undefined)).toBe(false);
	});

	it('supera solo si la estimación es mayor que el máximo', () => {
		expect(exceedsRequestLimit(50, 40)).toBe(true);
		expect(exceedsRequestLimit(50, 50)).toBe(false);
		expect(exceedsRequestLimit(50, 55)).toBe(false);
	});
});

describe('applyRequestLimit', () => {
	it('sin máximo cobra el cargo entero', () => {
		expect(applyRequestLimit(58_236_000, undefined)).toEqual({
			chargeMicro: 58_236_000,
			limitAbsorbedMicro: 0
		});
	});

	it('recorta al máximo y absorbe la diferencia', () => {
		expect(applyRequestLimit(58_236_000, 55_000_000)).toEqual({
			chargeMicro: 55_000_000,
			limitAbsorbedMicro: 3_236_000
		});
	});

	it('con el cargo por debajo del máximo no absorbe nada', () => {
		expect(applyRequestLimit(40, 55)).toEqual({ chargeMicro: 40, limitAbsorbedMicro: 0 });
	});
});
