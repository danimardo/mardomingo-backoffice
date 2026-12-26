// Fuente falsa de los tipos de referencia para las pruebas (T071): devuelve lo que la prueba programa y cuenta consultas.
import type { ReferenceRatesFetch, ReferenceRatesSource } from './reference-rates-source';

export interface FakeReferenceRates extends ReferenceRatesSource {
	readonly calls: number;
	next(result: ReferenceRatesFetch): void;
}

export function createFakeReferenceRates(
	initial: ReferenceRatesFetch = { status: 'empty' }
): FakeReferenceRates {
	let result: ReferenceRatesFetch = initial;
	let calls = 0;
	return {
		get calls() {
			return calls;
		},
		next(value) {
			result = value;
		},
		fetchAll() {
			calls += 1;
			return Promise.resolve(result);
		}
	};
}
