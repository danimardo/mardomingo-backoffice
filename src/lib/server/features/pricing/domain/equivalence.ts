// Equivalencia orientativa en la moneda de la persona (BE-FR-122; ID-FR-017 a 020; data-model «currency_rates»). Puro. No
// interviene en ningún cobro: el precio en euros es el único que se cobra, se factura y se registra.
import { daysFromCivil } from '$lib/shared/dates';
import { InvalidAmountError } from '$lib/shared/money';

/** Monedas con tipo de referencia diario del BCE (las que dejó de publicar o ya son euro no están). */
export const CURRENCIES = Object.freeze([
	'AUD',
	'BRL',
	'CAD',
	'CHF',
	'CNY',
	'CZK',
	'DKK',
	'GBP',
	'HKD',
	'HUF',
	'IDR',
	'ILS',
	'INR',
	'ISK',
	'JPY',
	'KRW',
	'MXN',
	'MYR',
	'NOK',
	'NZD',
	'PHP',
	'PLN',
	'RON',
	'SEK',
	'SGD',
	'THB',
	'TRY',
	'USD',
	'ZAR'
] as const);

export type Currency = (typeof CURRENCIES)[number];

/** Lo que se guarda: una moneda o «sin equivalencia». `null` es «según el navegador». */
export type CurrencyChoice = Currency | 'none';

/** Días que puede tener un tipo para seguir mostrándose (ID-FR-019). */
export const MAX_RATE_AGE_DAYS = 7;

// Regiones (ISO 3166-1) de cada moneda. Las de la zona euro y las de monedas sin tipo no están: sin equivalencia.
const REGIONS: Readonly<Record<Currency, string>> = Object.freeze({
	AUD: 'AU CC CX KI NF NR TV',
	BRL: 'BR',
	CAD: 'CA',
	CHF: 'CH LI',
	CNY: 'CN',
	CZK: 'CZ',
	DKK: 'DK FO GL',
	GBP: 'GB GG IM JE',
	HKD: 'HK',
	HUF: 'HU',
	IDR: 'ID',
	ILS: 'IL',
	INR: 'IN',
	ISK: 'IS',
	JPY: 'JP',
	KRW: 'KR',
	MXN: 'MX',
	MYR: 'MY',
	NOK: 'NO SJ',
	NZD: 'CK NU NZ PN TK',
	PHP: 'PH',
	PLN: 'PL',
	RON: 'RO',
	SEK: 'SE',
	SGD: 'SG',
	THB: 'TH',
	TRY: 'TR',
	USD: 'AS BQ EC FM GU IO MH MP PR PW SV TC TL UM US VG VI',
	ZAR: 'ZA'
});

const WITHOUT_DECIMALS: readonly Currency[] = Object.freeze(['ISK', 'JPY', 'KRW']);

export function isSupportedCurrency(value: unknown): value is Currency {
	return CURRENCIES.some((currency) => currency === value);
}

export function isCurrencyChoice(value: unknown): value is CurrencyChoice {
	return value === 'none' || isSupportedCurrency(value);
}

export function currencyOfRegion(region: string | undefined): Currency | null {
	return CURRENCIES.find((currency) => REGIONS[currency].split(' ').includes(region ?? '')) ?? null;
}

/** Moneda que se muestra: la elección del navegador, la de la cuenta o la de la región; `null`, solo euros. */
export function displayCurrencyOf(input: {
	readonly cookie: string | null | undefined;
	readonly account: string | null | undefined;
	readonly region: string | undefined;
}): Currency | null {
	const choice = [input.cookie, input.account].find(isCurrencyChoice);
	if (choice === undefined) return currencyOfRegion(input.region);
	return choice === 'none' ? null : choice;
}

function dayOf(civil: string): number {
	const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(civil);
	if (match === null) return Number.NaN;
	return daysFromCivil(Number(match[1]), Number(match[2]), Number(match[3]));
}

/** `true` si `hoy − fecha del BCE` no pasa de 7 días. Una fecha mal formada no está vigente. */
export function isFreshRate(ecbDate: string, today: string): boolean {
	return dayOf(today) - dayOf(ecbDate) <= MAX_RATE_AGE_DAYS;
}

export function decimalsOf(currency: Currency): 0 | 2 {
	return WITHOUT_DECIMALS.includes(currency) ? 0 : 2;
}

export interface ApproxPrice {
	readonly currency: Currency;
	/** En unidades de la moneda, ya redondeada a sus decimales. */
	readonly amount: number;
	readonly digits: 0 | 2;
}

/** `céntimos × tipo` en `BigInt`, redondeado (mitad hacia arriba) a los decimales de la moneda. */
export function approxPriceOf(
	cents: number,
	rate: { readonly currency: Currency; readonly ratePpm: number }
): ApproxPrice {
	if (!Number.isSafeInteger(cents) || cents < 0)
		throw new InvalidAmountError('céntimos no válidos');
	if (!Number.isSafeInteger(rate.ratePpm) || rate.ratePpm <= 0)
		throw new InvalidAmountError('tipo de cambio no positivo');
	const digits = decimalsOf(rate.currency);
	// céntimos × ppm / 10^6 son centésimas de la moneda; sin decimales se divide además entre 100.
	const divisor = BigInt(digits === 0 ? 100_000_000 : 1_000_000);
	const minor =
		(BigInt(cents) * BigInt(rate.ratePpm) * BigInt(2) + divisor) / (divisor * BigInt(2));
	return { currency: rate.currency, amount: Number(minor) / 10 ** digits, digits };
}
