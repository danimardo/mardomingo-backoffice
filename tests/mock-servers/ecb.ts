// Simulador del servicio de datos del BCE (R13; Historias 15.23; T149). Responde a `GET …/service/data/EXR/D.USD.EUR.SP00.A`
// con el CSV de la última observación según el escenario activo: `ok` (1,0870 con fecha 9-oct-2026), `empty` (200 sin
// publicación, como un fin de semana), `invalid` (CSV que no encaja), `stale` (una observación antigua), `http` (500) y
// `down` (503). En la ruta de todas las monedas, `ok` devuelve la respuesta grabada. Guarda las peticiones para comprobar la URL y la cabecera.
import { readFileSync } from 'node:fs';
import { startMockServer, type MockReply, type MockRequest, type MockServer } from './server';

export const ECB_PATH = '/service/data/EXR/D.USD.EUR.SP00.A';
/** Todas las monedas contra el euro, para la equivalencia orientativa (T070). */
export const ECB_ALL_PATH = '/service/data/EXR/D..EUR.SP00.A';
/** Respuesta grabada del BCE (26-dic-2026). */
const ALL_RATES = readFileSync(
	new URL('../fixtures/ecb/reference-rates.csv', import.meta.url),
	'utf8'
);
const HEADER = 'KEY,FREQ,CURRENCY,CURRENCY_DENOM,EXR_TYPE,EXR_SUFFIX,TIME_PERIOD,OBS_VALUE';

function observation(timePeriod: string, rate: string): string {
	return `${HEADER}\nEXR.D.USD.EUR.EUR.SP00.A,D,USD,EUR,SP00,A,${timePeriod},${rate}\n`;
}

export function startEcbMock(): Promise<MockServer> {
	return startMockServer(
		(request: MockRequest): MockReply => {
			if (request.method !== 'GET') return { status: 404 };
			const all = request.path === ECB_ALL_PATH;
			if (!all && request.path !== ECB_PATH) return { status: 404 };
			switch (request.scenario) {
				case 'ok':
					return {
						status: 200,
						text: all ? ALL_RATES : observation('2026-10-09', '1.0870'),
						contentType: 'text/csv'
					};
				case 'empty':
					return { status: 200, text: '', contentType: 'text/csv' };
				case 'invalid':
					return { status: 200, text: 'esto no es un CSV del BCE\n', contentType: 'text/csv' };
				case 'stale':
					return {
						status: 200,
						text: observation('2026-10-02', '1.0850'),
						contentType: 'text/csv'
					};
				case 'missing':
					return { status: 404 };
				case 'down':
					return { status: 503, text: 'no disponible', contentType: 'text/plain' };
				default:
					return { status: 500, text: 'error', contentType: 'text/plain' };
			}
		},
		{ initialScenario: 'ok' }
	);
}
