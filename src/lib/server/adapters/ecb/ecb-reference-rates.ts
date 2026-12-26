// Adaptador real de los tipos de referencia del BCE (BE-FR-122; D-08; T070). `GET …/service/data/EXR/D..EUR.SP00.A`: la
// moneda vacía es el comodín de la serie (documentación de la API de datos del BCE, «Syntax definition»). No se envía ningún
// dato de nadie. Una fila que no encaja se descarta (esa moneda queda sin equivalencia); si no queda ninguna, o la cabecera
// no es la esperada, la respuesta es `invalid`.
import * as z from 'zod';
import type {
	ReferenceRate,
	ReferenceRatesFetch,
	ReferenceRatesSource
} from './reference-rates-source';

export const REFERENCE_RATES_PATH = '/service/data/EXR/D..EUR.SP00.A';
const HEADER = 'KEY,FREQ,CURRENCY,CURRENCY_DENOM,EXR_TYPE,EXR_SUFFIX,TIME_PERIOD,OBS_VALUE';
const DEFAULT_TIMEOUT_MS = 10_000;

const ROW = z.object({
	currency: z.string().regex(/^[A-Z]{3}$/),
	denominator: z.literal('EUR'),
	date: z.iso.date(),
	rate: z.string().regex(/^\d+(\.\d{1,6})?$/)
});

/** Interpreta el CSV de todas las monedas. Exportado para probarlo sin red. */
export function parseReferenceRatesCsv(text: string): ReferenceRatesFetch {
	const [header, ...lines] = text.split(/\r?\n/).filter((line) => line.trim() !== '');
	if (header === undefined) return { status: 'empty' };
	if (header !== HEADER) return { status: 'error', reason: 'invalid' };
	const rates: ReferenceRate[] = [];
	for (const line of lines) {
		const fields = line.split(',');
		if (fields.length !== 8) continue;
		const row = ROW.safeParse({
			currency: fields[2],
			denominator: fields[3],
			date: fields[6],
			rate: fields[7]
		});
		if (!row.success) continue;
		rates.push({ currency: row.data.currency, date: row.data.date, rate: row.data.rate });
	}
	return rates.length === 0
		? { status: 'error', reason: 'invalid' }
		: { status: 'observations', rates };
}

export function createEcbReferenceRates(options: {
	/** `https://data-api.ecb.europa.eu` en producción; el simulador en pruebas. */
	readonly endpoint: string;
	readonly timeoutMs?: number;
}): ReferenceRatesSource {
	const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
	return {
		async fetchAll(): Promise<ReferenceRatesFetch> {
			try {
				const url = `${options.endpoint}${REFERENCE_RATES_PATH}?format=csvdata&detail=dataonly&lastNObservations=1`;
				const response = await fetch(url, {
					headers: { accept: 'text/csv' },
					signal: AbortSignal.timeout(timeoutMs)
				});
				if (response.status >= 500) return { status: 'error', reason: 'unavailable' };
				if (!response.ok) return { status: 'error', reason: 'http' };
				return parseReferenceRatesCsv(await response.text());
			} catch {
				return { status: 'error', reason: 'unavailable' };
			}
		}
	};
}
