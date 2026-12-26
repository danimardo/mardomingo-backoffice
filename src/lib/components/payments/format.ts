import { formatCredits as formatCreditsMicro } from '$lib/format/credits';
import * as m from '$lib/paraglide/messages.js';
// Formato de cifras según la etiqueta de formato: euros y créditos con la regla de BE-FR-22 (UX-05).
export function formatEuros(cents: number, formatTag: string): string {
	return new Intl.NumberFormat(formatTag, {
		style: 'currency',
		currency: 'EUR',
		useGrouping: 'always'
	}).format(cents / 100);
}

/** Cifra orientativa ya redondeada por el servidor (`pricing`); el precio que se cobra es el de euros. */
export interface ApproxAmount {
	readonly currency: string;
	readonly amount: number;
	/** Decimales de la moneda. */
	readonly digits: number;
}

/** «Aprox. 10,70 US$»: siempre con su marca de aproximación (ID-FR-017). */
export function formatApprox(approx: ApproxAmount, formatTag: string): string {
	const amount = new Intl.NumberFormat(formatTag, {
		style: 'currency',
		currency: approx.currency,
		minimumFractionDigits: approx.digits,
		maximumFractionDigits: approx.digits,
		useGrouping: 'always'
	}).format(approx.amount);
	return m.currency_approx({ amount });
}

/** Créditos a partir de micro-créditos (×10⁶), con la regla de BE-FR-22: 10 o más sin decimales, menos de 10 con uno. */
export function formatCredits(creditsMicro: number, formatTag: string): string {
	return formatCreditsMicro(creditsMicro, formatTag);
}

/** Créditos que da cada euro del paquete, bonificación incluida (para comparar paquetes; el cobro es el precio). */
export function formatCreditsPerEuro(
	priceCents: number,
	creditsMicro: number,
	formatTag: string
): string {
	if (priceCents <= 0) return '';
	return formatCreditsMicro(perEuroMicro(priceCents, creditsMicro), formatTag);
}

/** Micro-créditos por euro pagado; 0 sin precio. Sirve también para elegir la forma plural. */
export function perEuroMicro(priceCents: number, creditsMicro: number): number {
	return priceCents <= 0 ? 0 : Math.round((creditsMicro * 100) / priceCents);
}

/** Micro-créditos que aporta la bonificación: los créditos del paquete ya la incluyen (`packCreditsMicro`). */
export function bonusCreditsMicro(creditsMicro: number, bonusPct: number): number {
	if (bonusPct <= 0) return 0;
	return Math.round(creditsMicro - (creditsMicro * 100) / (100 + bonusPct));
}

/** Paquete que se destaca: el de mayor bonificación; con empate, el primero. Sin ninguna bonificación, ninguno. */
export function bestPackId(packs: readonly { id: string; bonusPct: number }[]): string | null {
	let best: { id: string; bonusPct: number } | null = null;
	for (const pack of packs) {
		if (pack.bonusPct > 0 && (best === null || pack.bonusPct > best.bonusPct)) best = pack;
	}
	return best?.id ?? null;
}
