// Equivalencia orientativa de moneda (BE-FR-122; ID-FR-017 a 020; T068).
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
	approxPriceOf,
	CURRENCIES,
	currencyOfRegion,
	decimalsOf,
	displayCurrencyOf,
	isCurrencyChoice,
	isFreshRate,
	isSupportedCurrency
} from './equivalence';

describe('BE-FR-122 CA3 · moneda de la región', () => {
	it.each([
		['US', 'USD'],
		['IN', 'INR'],
		['GB', 'GBP'],
		['JE', 'GBP'],
		['CH', 'CHF'],
		['LI', 'CHF'],
		['BR', 'BRL'],
		['EC', 'USD'],
		['SJ', 'NOK'],
		['GL', 'DKK'],
		['TV', 'AUD'],
		['CK', 'NZD'],
		['JP', 'JPY']
	])('%s usa %s', (region, currency) => {
		expect(currencyOfRegion(region)).toBe(currency);
	});

	it.each(['ES', 'DE', 'BG', 'HR', 'AR', 'RU', 'ZZ', '419', '', 'toString', undefined])(
		'%s no tiene equivalencia (zona euro, sin tipo o desconocida)',
		(region) => {
			expect(currencyOfRegion(region)).toBeNull();
		}
	);
});

describe('BE-FR-122 CA3 · elección', () => {
	const none = { cookie: undefined, account: null, region: undefined };

	it('sin elección usa la región del navegador', () => {
		expect(displayCurrencyOf({ ...none, region: 'US' })).toBe('USD');
		expect(displayCurrencyOf({ ...none, region: 'ES' })).toBeNull();
		expect(displayCurrencyOf(none)).toBeNull();
	});

	it('la cookie manda sobre la cuenta, y la cuenta sobre la región', () => {
		expect(displayCurrencyOf({ cookie: 'GBP', account: 'INR', region: 'US' })).toBe('GBP');
		expect(displayCurrencyOf({ cookie: undefined, account: 'INR', region: 'US' })).toBe('INR');
	});

	it('«none» desactiva la equivalencia', () => {
		expect(displayCurrencyOf({ cookie: 'none', account: 'INR', region: 'US' })).toBeNull();
		expect(displayCurrencyOf({ cookie: undefined, account: 'none', region: 'US' })).toBeNull();
	});

	it('un valor guardado no admitido se ignora', () => {
		expect(displayCurrencyOf({ cookie: 'XXX', account: 'eur', region: 'US' })).toBe('USD');
	});

	it('reconoce las elecciones que se pueden guardar', () => {
		expect(isCurrencyChoice('none')).toBe(true);
		expect(isCurrencyChoice('USD')).toBe(true);
		expect(isCurrencyChoice('EUR')).toBe(false);
		expect(isCurrencyChoice('auto')).toBe(false);
		expect(isSupportedCurrency('none')).toBe(false);
		expect(isSupportedCurrency(12)).toBe(false);
	});
});

describe('BE-FR-122 CA4 · vigencia de 7 días', () => {
	it.each([
		['2026-12-26', true],
		['2026-12-19', true],
		['2026-12-18', false],
		['2025-12-26', false],
		['2026-12-27', true]
	])('un tipo del %s, el 26-dic-2026, vigente: %s', (ecbDate, fresh) => {
		expect(isFreshRate(ecbDate, '2026-12-26')).toBe(fresh);
	});

	it('una fecha mal formada no está vigente', () => {
		expect(isFreshRate('ayer', '2026-12-26')).toBe(false);
		expect(isFreshRate('2026-12-26', '')).toBe(false);
	});
});

describe('BE-FR-122 · cifra en la moneda', () => {
	it('10,00 € a 1,0695 son 10,70 $ (mitad hacia arriba)', () => {
		expect(approxPriceOf(1000, { currency: 'USD', ratePpm: 1_069_500 })).toEqual({
			currency: 'USD',
			amount: 10.7,
			digits: 2
		});
		expect(approxPriceOf(1, { currency: 'USD', ratePpm: 1_500_000 }).amount).toBe(0.02);
	});

	it('el yen, el won y la corona islandesa no llevan decimales', () => {
		expect(decimalsOf('JPY')).toBe(0);
		expect(decimalsOf('KRW')).toBe(0);
		expect(decimalsOf('ISK')).toBe(0);
		expect(decimalsOf('INR')).toBe(2);
		expect(approxPriceOf(1000, { currency: 'JPY', ratePpm: 173_215_000 })).toEqual({
			currency: 'JPY',
			amount: 1732,
			digits: 0
		});
	});

	it('es exacta con importes y tipos grandes (BigInt)', () => {
		// 10.000.000,01 € × 19.709,66: el producto intermedio supera el entero seguro.
		expect(approxPriceOf(1_000_000_001, { currency: 'IDR', ratePpm: 19_709_660_000 }).amount).toBe(
			197_096_600_197.1
		);
	});

	it('no baja al crecer el precio y nunca es negativa', () => {
		fc.assert(
			fc.property(
				fc.integer({ min: 0, max: 100_000_000 }),
				fc.integer({ min: 1, max: 2_000_000_000 }),
				fc.constantFrom(...CURRENCIES),
				(cents, ratePpm, currency) => {
					const value = approxPriceOf(cents, { currency, ratePpm }).amount;
					expect(value).toBeGreaterThanOrEqual(0);
					expect(approxPriceOf(cents + 1, { currency, ratePpm }).amount).toBeGreaterThanOrEqual(
						value
					);
				}
			)
		);
	});

	it('rechaza importes que no son céntimos enteros o tipos no positivos', () => {
		expect(() => approxPriceOf(1.5, { currency: 'USD', ratePpm: 1_000_000 })).toThrow();
		expect(() => approxPriceOf(-1, { currency: 'USD', ratePpm: 1_000_000 })).toThrow();
		expect(() => approxPriceOf(100, { currency: 'USD', ratePpm: 0 })).toThrow();
		expect(() => approxPriceOf(100, { currency: 'USD', ratePpm: 1.5 })).toThrow();
	});
});
