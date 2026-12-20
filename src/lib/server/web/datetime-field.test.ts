import { describe, expect, it } from 'vitest';
import { parseUtcMinute } from './datetime-field';

describe('parseUtcMinute (F-019)', () => {
	it('acepta AAAA-MM-DDTHH:MM y la variante con espacio, en UTC', () => {
		expect(parseUtcMinute('2026-10-01T08:00')).toEqual({
			kind: 'ok',
			ms: Date.UTC(2026, 9, 1, 8, 0)
		});
		expect(parseUtcMinute('2026-10-01 08:00')).toEqual({
			kind: 'ok',
			ms: Date.UTC(2026, 9, 1, 8, 0)
		});
		expect(parseUtcMinute('  2026-12-31T23:59 ')).toEqual({
			kind: 'ok',
			ms: Date.UTC(2026, 11, 31, 23, 59)
		});
	});

	it('un campo vacío es «sin fecha», no un error', () => {
		expect(parseUtcMinute('')).toEqual({ kind: 'empty' });
		expect(parseUtcMinute('   ')).toEqual({ kind: 'empty' });
	});

	it.each([
		'esto no es una fecha',
		'1 enero 2026',
		'2026/10/01T08:00',
		'2026-10-01',
		'2026-10-01T08:00:00',
		'2026-10-01T08:00Z',
		'2026-1-1T8:00',
		'26-10-01T08:00'
	])('rechaza el formato «%s»', (value) => {
		expect(parseUtcMinute(value)).toEqual({ kind: 'invalid' });
	});

	it.each([
		'2026-02-31T10:00',
		'2026-13-01T10:00',
		'2026-04-31T00:00',
		'2026-10-01T24:00',
		'2026-10-01T10:60'
	])('rechaza una fecha que no existe en el calendario («%s»)', (value) => {
		expect(parseUtcMinute(value)).toEqual({ kind: 'invalid' });
	});

	it('acepta el 29 de febrero solo en año bisiesto', () => {
		expect(parseUtcMinute('2028-02-29T10:00').kind).toBe('ok');
		expect(parseUtcMinute('2027-02-29T10:00').kind).toBe('invalid');
	});
});
