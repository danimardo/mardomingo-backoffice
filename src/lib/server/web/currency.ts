// Equivalencia orientativa en las páginas (BE-FR-122; contracts/locale.md, «Cookies»): lee la elección del navegador y de la
// cuenta, y deja a la ruta lo que pinta. La cifra la calcula `pricing`; el cobro es siempre en euros.
import type { Cookies, RequestEvent } from '@sveltejs/kit';
import {
	currencyViewOf,
	type Currency,
	type CurrencyChoice,
	type CurrencyRatesDeps,
	type CurrencyView
} from '$lib/server/features/pricing';

export const CURRENCY_COOKIE = 'mm_currency';

const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

export function currencyViewFor(
	deps: CurrencyRatesDeps,
	event: Pick<RequestEvent, 'cookies' | 'request' | 'locals'>
): CurrencyView {
	return currencyViewOf(deps, {
		cookie: event.cookies.get(CURRENCY_COOKIE),
		account: event.locals.user?.currency,
		acceptLanguage: event.request.headers.get('accept-language')
	});
}

/** Lo que necesita `CurrencyForm`; `null` si no hay ningún tipo vigente (no hay nada que elegir). */
export interface CurrencyFormData {
	readonly selected: Currency | 'none' | 'auto';
	readonly options: readonly Currency[];
	/** Moneda y fecha del tipo que se está usando, para la nota; `null` si solo se ven euros. */
	readonly note: { readonly currency: Currency; readonly date: string } | null;
	readonly redirectTo: string;
}

export function currencyFormOf(view: CurrencyView, url: URL): CurrencyFormData | null {
	if (view.options.length === 0) return null;
	const { choice, equivalence, options } = view;
	const offered = choice === 'none' || options.some((option) => option === choice);
	return {
		selected: choice !== null && offered ? choice : 'auto',
		options,
		note: equivalence === null ? null : { currency: equivalence.currency, date: equivalence.date },
		redirectTo: `${url.pathname}${url.search}`
	};
}

/** Recuerda la elección en el navegador; `null` («según el navegador») borra la cookie. */
export function writeCurrencyCookie(cookies: Cookies, choice: CurrencyChoice | null): void {
	if (choice === null) {
		cookies.delete(CURRENCY_COOKIE, { path: '/' });
		return;
	}
	// `Secure` lo pone SvelteKit en todo origen salvo `http://localhost`, como en la del idioma.
	cookies.set(CURRENCY_COOKIE, choice, {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		maxAge: ONE_YEAR_SECONDS
	});
}
