// Caducidad del saldo de regalo (IN-FR-020; R-04, R-12; spec 009): fin del día de Madrid N días después de aceptar, o sin
// caducidad con un instante centinela.
import { describe, expect, it } from 'vitest';
import { toEpochMs } from '$lib/shared/time';
import { NO_EXPIRY_MS, expiryOrNull, giftExpiryOf } from './gift';

const at = (iso: string) => toEpochMs(Date.parse(iso));
const utc = (ms: number) => new Date(ms).toISOString();

describe('giftExpiryOf', () => {
	it('vale hasta el final del día de Madrid N días después', () => {
		expect(utc(giftExpiryOf(at('2026-01-10T12:00:00Z'), 1))).toBe('2026-01-11T23:00:00.000Z');
	});

	it('cuenta días civiles de Madrid aunque en UTC todavía sea el día anterior', () => {
		expect(utc(giftExpiryOf(at('2026-01-10T23:30:00Z'), 1))).toBe('2026-01-12T23:00:00.000Z');
	});

	it('respeta los cambios de hora', () => {
		expect(utc(giftExpiryOf(at('2026-03-27T12:00:00Z'), 2))).toBe('2026-03-29T22:00:00.000Z');
		expect(utc(giftExpiryOf(at('2026-10-23T12:00:00Z'), 2))).toBe('2026-10-25T23:00:00.000Z');
	});

	it('sin caducidad devuelve el centinela', () => {
		expect(giftExpiryOf(at('2026-01-10T12:00:00Z'), null)).toBe(NO_EXPIRY_MS);
		expect(utc(NO_EXPIRY_MS)).toBe('9999-12-31T00:00:00.000Z');
	});
});

describe('expiryOrNull', () => {
	it('traduce el centinela a «sin caducidad» y deja el resto', () => {
		expect(expiryOrNull(NO_EXPIRY_MS)).toBeNull();
		expect(expiryOrNull(null)).toBeNull();
		expect(expiryOrNull(1_000)).toBe(1_000);
	});
});
