// W03 · `/precios` (contracts/web-routes.md W03; BE-FR-73, BE-FR-113). Paquetes a la venta con ejemplos de para qué da cada
// uno y, debajo, el coste típico por operación. La ruta compone `payments` (paquetes) y `pricing` (costes en créditos).
// Público y sin acciones; nunca expone el modelo, el margen ni el coste real.
import { getComposition } from '$lib/server/composition.cache';
import { publicPricePage } from '$lib/server/features/pricing';
import { currencyFormOf, currencyViewFor } from '$lib/server/web/currency';
import { packExamples } from '$lib/server/web/price-examples';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ cookies, locals, request, url }) => {
	const composition = getComposition();
	const prices = publicPricePage(composition.pricing, locals.locale);
	const signedIn = locals.user !== null;
	// Cifra orientativa junto al precio en euros (BE-FR-122).
	const currency = currencyViewFor(composition.currencyRates, { cookies, request, locals });
	return {
		groups: prices.groups,
		dictationMinuteMicro: prices.examples.dictationMinuteMicro,
		computedOn: prices.computedOn,
		signedIn,
		currencyForm: currencyFormOf(currency, url),
		// Con el proveedor simulado en producción solo compran testers y administradores (BE-FR-25 CA2): la página no lo promete.
		canPurchase: composition.payments.availability(locals.user?.role ?? 'user').canPurchase,
		packs: composition.payments.packsForSale(locals.locale).map((pack) => ({
			...pack,
			approx: currency.equivalence?.approx(pack.priceCents) ?? null,
			examples: packExamples(pack.creditsMicro, prices)
		}))
	};
};
