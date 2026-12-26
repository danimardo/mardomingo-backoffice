// Tipos de referencia y equivalencia orientativa (BE-FR-122; ID-FR-017 a 020; D-08). La consulta al BCE va fuera de la
// transacción, que es síncrona; sin publicación o con un fallo se conservan los últimos, y pasados 7 días dejan de mostrarse.
import type { Clock } from '$lib/server/adapters/clock/clock';
import type { ReferenceRatesSource } from '$lib/server/adapters/ecb/reference-rates-source';
import type { Db } from '$lib/server/db/client';
import { immediateTransaction } from '$lib/server/db/tx';
import type { Logger } from '$lib/server/logging/logger';
import { preferredRegionOf } from '$lib/shared/locale';
import { toPpm, type Ppm } from '$lib/shared/money';
import { toCivilDate, type CivilDate } from '$lib/shared/time';
import {
	approxPriceOf,
	displayCurrencyOf,
	isCurrencyChoice,
	isFreshRate,
	isSupportedCurrency,
	type ApproxPrice,
	type Currency,
	type CurrencyChoice
} from './domain/equivalence';
import { parseRatePpm } from './domain/fx';
import { currencyRates } from './schema';

export interface CurrencyRatesDeps {
	readonly db: Db;
	readonly logger: Logger;
	readonly clock: Clock;
	readonly source: ReferenceRatesSource;
}

export type RatesOutcome =
	| { readonly status: 'updated'; readonly count: number }
	| { readonly status: 'no_publication' }
	| { readonly status: 'failed'; readonly reason: 'http' | 'unavailable' | 'invalid' };

interface NewRate {
	readonly currency: Currency;
	readonly ratePpm: Ppm;
	readonly ecbDate: CivilDate;
}

/** Consulta el BCE y sustituye los tipos guardados (BE-FR-122 CA4). */
export async function refreshCurrencyRates(deps: CurrencyRatesDeps): Promise<RatesOutcome> {
	const fetched = await deps.source.fetchAll();
	if (fetched.status === 'empty') return { status: 'no_publication' };
	const fail = (reason: 'http' | 'unavailable' | 'invalid'): RatesOutcome => {
		deps.logger.emit('pricing.currency.refresh_failed', { reason });
		return { status: 'failed', reason };
	};
	if (fetched.status === 'error') return fail(fetched.reason);

	const rows: NewRate[] = [];
	for (const { currency, date, rate } of fetched.rates) {
		if (!isSupportedCurrency(currency)) continue;
		try {
			rows.push({ currency, ratePpm: toPpm(parseRatePpm(rate)), ecbDate: toCivilDate(date) });
		} catch {
			// Un tipo nulo o ilegible deja esa moneda sin equivalencia.
		}
	}
	if (rows.length === 0) return fail('invalid');

	const fetchedAt = deps.clock.now();
	immediateTransaction(deps.db, (tx) => {
		tx.delete(currencyRates).run();
		tx.insert(currencyRates)
			.values(rows.map((row) => ({ ...row, fetchedAt })))
			.run();
	});
	deps.logger.emit('pricing.currency.refreshed', {});
	return { status: 'updated', count: rows.length };
}

export interface Equivalence {
	readonly currency: Currency;
	/** Fecha de publicación del tipo. */
	readonly date: string;
	/** Cifra orientativa de un importe en céntimos de euro. */
	approx(cents: number): ApproxPrice;
}

export interface CurrencyView {
	/** La equivalencia a mostrar, o `null`: solo euros. */
	readonly equivalence: Equivalence | null;
	/** Monedas que se pueden elegir: las que tienen tipo vigente. */
	readonly options: readonly Currency[];
	/** Elección guardada, o `null` si sigue al navegador. */
	readonly choice: CurrencyChoice | null;
}

/** Lo que ve una persona: su elección guardada (navegador y cuenta) y, sin ella, la región de su navegador. */
export function currencyViewOf(
	deps: CurrencyRatesDeps,
	input: {
		readonly cookie: string | null | undefined;
		readonly account: string | null | undefined;
		readonly acceptLanguage: string | null | undefined;
	}
): CurrencyView {
	const today = String(deps.clock.today());
	const fresh = new Map(
		deps.db
			.select()
			.from(currencyRates)
			.all()
			.filter((row) => isFreshRate(row.ecbDate, today))
			.map((row) => [row.currency, row])
	);
	const options = [...fresh.keys()].filter(isSupportedCurrency).sort();
	const choice = [input.cookie, input.account].find(isCurrencyChoice) ?? null;
	const currency = displayCurrencyOf({
		cookie: input.cookie,
		account: input.account,
		region: preferredRegionOf(input.acceptLanguage)
	});
	const row = currency === null ? undefined : fresh.get(currency);
	const equivalence =
		currency === null || row === undefined
			? null
			: {
					currency,
					date: String(row.ecbDate),
					approx: (cents: number) => approxPriceOf(cents, { currency, ratePpm: row.ratePpm })
				};
	return { equivalence, options, choice };
}
