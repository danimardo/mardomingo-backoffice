// Elección de moneda en las páginas y en la cuenta (BE-FR-122 CA3; T072).
import { eq } from 'drizzle-orm';
import { afterEach, describe, expect, it } from 'vitest';
import { setCurrency } from '$lib/server/features/accounts/currency';
import { user } from '$lib/server/features/accounts/schema';
import { approxPriceOf } from '$lib/server/features/pricing/domain/equivalence';
import type { CurrencyView } from '$lib/server/features/pricing';
import { copyOfTemplate } from '../../../../tests/builders/database';
import { createInMemoryCookies } from '../../../../tests/builders/request-event';
import { CURRENCY_COOKIE, currencyFormOf, writeCurrencyCookie } from './currency';

const url = new URL('https://ejemplo.test/panel/comprar?paquete=x');

const view = (overrides: Partial<CurrencyView>): CurrencyView => ({
	equivalence: null,
	options: ['GBP', 'USD'],
	choice: null,
	...overrides
});

let dispose: (() => void) | undefined;
afterEach(() => {
	dispose?.();
	dispose = undefined;
});

describe('BE-FR-122 · formulario de moneda', () => {
	it('sin tipos vigentes no hay formulario', () => {
		expect(currencyFormOf(view({ options: [] }), url)).toBeNull();
	});

	it('sigue al navegador, sin nota si solo hay euros', () => {
		expect(currencyFormOf(view({}), url)).toEqual({
			selected: 'auto',
			options: ['GBP', 'USD'],
			note: null,
			redirectTo: '/panel/comprar?paquete=x'
		});
	});

	it('marca la elección y da la moneda y la fecha del tipo', () => {
		const form = currencyFormOf(
			view({
				choice: 'USD',
				equivalence: {
					currency: 'USD',
					date: '2026-12-24',
					approx: (cents) => approxPriceOf(cents, { currency: 'USD', ratePpm: 1_000_000 })
				}
			}),
			url
		);

		expect(form?.selected).toBe('USD');
		expect(form?.note).toEqual({ currency: 'USD', date: '2026-12-24' });
		expect(currencyFormOf(view({ choice: 'none' }), url)?.selected).toBe('none');
		// Una elección sin tipo vigente no se puede marcar en la lista.
		expect(currencyFormOf(view({ choice: 'INR' }), url)?.selected).toBe('auto');
	});

	it('la cookie recuerda la elección y «según el navegador» la borra', () => {
		const cookies = createInMemoryCookies();

		writeCurrencyCookie(cookies, 'none');
		expect(cookies.get(CURRENCY_COOKIE)).toBe('none');

		writeCurrencyCookie(cookies, null);
		expect(cookies.get(CURRENCY_COOKIE)).toBeUndefined();
	});

	it('la cuenta guarda la elección', () => {
		const database = copyOfTemplate();
		dispose = () => {
			database.dispose();
		};
		database.db
			.insert(user)
			.values({ id: 'usr_c', email: 'c@ejemplo.es', emailNormalized: 'c@ejemplo.es' })
			.run();
		const stored = () =>
			database.db.select({ currency: user.currency }).from(user).where(eq(user.id, 'usr_c')).get();

		setCurrency(database.db, 'usr_c', 'USD');
		expect(stored()).toEqual({ currency: 'USD' });
		setCurrency(database.db, 'usr_c', null);
		expect(stored()).toEqual({ currency: null });
	});
});
