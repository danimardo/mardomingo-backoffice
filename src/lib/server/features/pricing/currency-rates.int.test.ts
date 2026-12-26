// Tipos de referencia y equivalencia contra la base (BE-FR-122; T071).
import { afterEach, describe, expect, it } from 'vitest';
import { createFakeReferenceRates } from '$lib/server/adapters/ecb/fake-reference-rates';
import { mutableClock } from '../../../../../tests/builders/clock';
import { createFakeLogger, eventsNamed } from '../../../../../tests/builders/fake-logger';
import { copyOfTemplate } from '../../../../../tests/builders/database';
import { currencyViewOf, refreshCurrencyRates } from './index';

const rates = (...list: [string, string, string?][]) => ({
	status: 'observations' as const,
	rates: list.map(([currency, rate, date = '2026-12-24']) => ({ currency, rate, date }))
});

let dispose: (() => void) | undefined;
afterEach(() => {
	dispose?.();
});

function setup() {
	const database = copyOfTemplate();
	dispose = () => {
		database.dispose();
	};
	const source = createFakeReferenceRates();
	const logger = createFakeLogger();
	const clock = mutableClock(Date.parse('2026-12-26T12:00:00Z'));
	return { deps: { db: database.db, logger, clock, source }, source, logger, clock };
}

const visitor = { cookie: undefined, account: null, acceptLanguage: 'en-US,en;q=0.9' };

describe('BE-FR-122 CA4 · tipos del BCE', () => {
	it('guarda las monedas admitidas y sustituye las anteriores', async () => {
		const { deps, source } = setup();
		source.next(rates(['USD', '1.0695'], ['GBP', '0.83718'], ['XXX', '1'], ['INR', '0']));
		expect(await refreshCurrencyRates(deps)).toEqual({ status: 'updated', count: 2 });
		expect(currencyViewOf(deps, visitor).options).toEqual(['GBP', 'USD']);

		source.next(rates(['INR', '99.3505']));
		await refreshCurrencyRates(deps);

		expect(currencyViewOf(deps, visitor).options).toEqual(['INR']);
	});

	it('sin publicación o con un fallo conserva los últimos', async () => {
		const { deps, source, logger } = setup();
		source.next(rates(['USD', '1.0695']));
		await refreshCurrencyRates(deps);

		source.next({ status: 'empty' });
		expect(await refreshCurrencyRates(deps)).toEqual({ status: 'no_publication' });
		source.next({ status: 'error', reason: 'unavailable' });
		expect(await refreshCurrencyRates(deps)).toEqual({ status: 'failed', reason: 'unavailable' });
		source.next(rates(['XXX', '1']));
		expect(await refreshCurrencyRates(deps)).toEqual({ status: 'failed', reason: 'invalid' });

		expect(currencyViewOf(deps, visitor).options).toEqual(['USD']);
		expect(eventsNamed(logger, 'pricing.currency.refresh_failed')).toHaveLength(2);
	});

	it('con más de 7 días deja de mostrarse', async () => {
		const { deps, source } = setup();
		source.next(rates(['USD', '1.0695', '2026-12-19'], ['GBP', '0.83', '2026-12-18']));
		await refreshCurrencyRates(deps);

		const view = currencyViewOf(deps, visitor);
		expect(view.options).toEqual(['USD']);
		expect(view.equivalence?.currency).toBe('USD');
		expect(currencyViewOf(deps, { ...visitor, cookie: 'GBP' }).equivalence).toBeNull();
	});
});

describe('BE-FR-122 CA3 · lo que ve cada persona', () => {
	it('región, cuenta, cookie y «none»', async () => {
		const { deps, source } = setup();
		source.next(rates(['USD', '1.0695'], ['INR', '99.3505']));
		await refreshCurrencyRates(deps);

		const byRegion = currencyViewOf(deps, visitor);
		expect(byRegion.choice).toBeNull();
		expect(byRegion.equivalence?.approx(1000)).toEqual({
			currency: 'USD',
			amount: 10.7,
			digits: 2
		});
		expect(byRegion.equivalence?.date).toBe('2026-12-24');
		expect(currencyViewOf(deps, { ...visitor, account: 'INR' }).equivalence?.currency).toBe('INR');
		const off = currencyViewOf(deps, { ...visitor, cookie: 'none', account: 'INR' });
		expect(off.choice).toBe('none');
		expect(off.equivalence).toBeNull();
		expect(currencyViewOf(deps, { ...visitor, acceptLanguage: 'es-ES' }).equivalence).toBeNull();
		// Región con moneda, pero sin tipo publicado.
		expect(currencyViewOf(deps, { ...visitor, acceptLanguage: 'en-GB' }).equivalence).toBeNull();
	});

	it('sin tipos no hay nada que elegir', () => {
		const { deps } = setup();

		expect(currencyViewOf(deps, visitor)).toEqual({
			equivalence: null,
			options: [],
			choice: null
		});
	});
});
