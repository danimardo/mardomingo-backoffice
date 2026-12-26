// Adaptador de los tipos de referencia del BCE contra el simulador, con una respuesta grabada (T070; BE-FR-122 CA4). La
// grabación es del 26-dic-2026; la clave `D..EUR.SP00.A` (moneda vacía = todas) está en la documentación de la API.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startEcbMock } from '../../../../../tests/mock-servers/ecb';
import type { MockServer } from '../../../../../tests/mock-servers/server';
import { createEcbReferenceRates, parseReferenceRatesCsv } from './ecb-reference-rates';
import { createFakeReferenceRates } from './fake-reference-rates';

const HEADER = 'KEY,FREQ,CURRENCY,CURRENCY_DENOM,EXR_TYPE,EXR_SUFFIX,TIME_PERIOD,OBS_VALUE';
const row = (currency: string, rate: string, date = '2026-12-24') =>
	`EXR.D.${currency}.EUR.SP00.A,D,${currency},EUR,SP00,A,${date},${rate}`;

let mock: MockServer;
beforeAll(async () => {
	mock = await startEcbMock();
});
afterAll(async () => {
	await mock.close();
});

const source = () => createEcbReferenceRates({ endpoint: mock.url, timeoutMs: 2000 });

describe('tipos de referencia del BCE', () => {
	it('lee todas las monedas de la respuesta grabada', async () => {
		mock.scenario('ok');

		const result = await source().fetchAll();

		expect(result.status).toBe('observations');
		if (result.status !== 'observations') return;
		expect(result.rates).toHaveLength(44);
		expect(result.rates).toContainEqual({ currency: 'USD', date: '2026-12-24', rate: '1.0695' });
		// Las monedas que ya no publica llegan con su última fecha: las oculta la regla de los 7 días.
		expect(result.rates).toContainEqual({ currency: 'RUB', date: '2022-03-01', rate: '117.201' });
		const request = mock.requests.at(-1);
		expect(request?.path).toBe('/service/data/EXR/D..EUR.SP00.A');
		expect(request?.query).toBe('?format=csvdata&detail=dataonly&lastNObservations=1');
		expect(request?.headers.accept).toBe('text/csv');
	});

	it.each([
		['empty', { status: 'empty' }],
		['invalid', { status: 'error', reason: 'invalid' }],
		['down', { status: 'error', reason: 'unavailable' }],
		['http', { status: 'error', reason: 'unavailable' }],
		['missing', { status: 'error', reason: 'http' }]
	])('el escenario %s no inventa tipos', async (scenario, expected) => {
		mock.scenario(scenario);

		expect(await source().fetchAll()).toEqual(expected);
	});

	it('sin nadie que responda, no disponible', async () => {
		const closed = createEcbReferenceRates({ endpoint: 'http://127.0.0.1:9' });

		expect(await closed.fetchAll()).toEqual({ status: 'error', reason: 'unavailable' });
	});

	it('descarta las filas que no encajan y conserva las demás', () => {
		const csv = [
			HEADER,
			row('USD', '1.07'),
			row('GBP', 'NaN'),
			row('CHF', ''),
			row('JPY', '173.21', '2026-13-40'),
			'EXR.D.SEK,D,SEK',
			row('usd', '1.07')
		].join('\r\n');

		expect(parseReferenceRatesCsv(csv)).toEqual({
			status: 'observations',
			rates: [{ currency: 'USD', date: '2026-12-24', rate: '1.07' }]
		});
	});

	it('sin ninguna fila válida o con otra cabecera, no vale', () => {
		const invalid = { status: 'error', reason: 'invalid' };
		expect(parseReferenceRatesCsv(`${HEADER}\n${row('USD', 'x')}\n`)).toEqual(invalid);
		expect(parseReferenceRatesCsv(`${HEADER}\n`)).toEqual(invalid);
		expect(parseReferenceRatesCsv('otra,cabecera\n1,2\n')).toEqual(invalid);
		expect(parseReferenceRatesCsv('\n')).toEqual({ status: 'empty' });
	});

	it('la fuente falsa devuelve lo programado y cuenta las consultas', async () => {
		const fake = createFakeReferenceRates();
		expect(await fake.fetchAll()).toEqual({ status: 'empty' });
		fake.next({ status: 'error', reason: 'http' });
		expect(await fake.fetchAll()).toEqual({ status: 'error', reason: 'http' });
		expect(fake.calls).toBe(2);
	});
});
