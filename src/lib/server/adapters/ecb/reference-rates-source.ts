// Puerto de los tipos de referencia del BCE de todas las monedas, para la equivalencia orientativa (BE-FR-122; D-08). Es
// otro puerto que `FxSource`: aquel fija un tipo que interviene en los cobros y este nunca.

export interface ReferenceRate {
	/** Código ISO 4217 tal como lo publica el BCE (incluye monedas que ya no publica, con su fecha antigua). */
	readonly currency: string;
	/** Fecha de la observación, `YYYY-MM-DD`. */
	readonly date: string;
	/** Unidades de la moneda por euro, como texto decimal. */
	readonly rate: string;
}

export type ReferenceRatesFetch =
	| { readonly status: 'observations'; readonly rates: readonly ReferenceRate[] }
	| { readonly status: 'empty' }
	| { readonly status: 'error'; readonly reason: 'http' | 'unavailable' | 'invalid' };

export interface ReferenceRatesSource {
	/** Última observación de cada moneda contra el euro. Nunca lanza: los fallos vuelven como `error`. */
	fetchAll(): Promise<ReferenceRatesFetch>;
}
