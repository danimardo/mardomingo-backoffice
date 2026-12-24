// Ejemplos de «para qué da cada paquete» de la página de precios (BE-FR-113). Puro: parte de los créditos del paquete
// (`payments`) y de los costes típicos publicados (`pricing`), que compone la ruta. No hay cifras fijas: sin datos, no hay
// ejemplos. Siempre redondea hacia abajo, para no prometer más de lo que da el paquete.
import type { PricePage } from '$lib/server/features/pricing';

const MAX_EXAMPLES = 3;

export type PackExample =
	| { readonly kind: 'dictation'; readonly minutes: number }
	| {
			readonly kind: 'operation';
			readonly name: string;
			readonly appName: string;
			readonly uses: number;
	  };

/** Hasta tres ejemplos: primero el dictado y después las operaciones con coste conocido, en el orden de la tabla. */
export function packExamples(
	creditsMicro: number,
	prices: Pick<PricePage, 'groups' | 'examples'>
): PackExample[] {
	const examples: PackExample[] = [];
	const minuteMicro = prices.examples.dictationMinuteMicro;
	if (minuteMicro !== null && minuteMicro > 0) {
		const minutes = Math.floor(creditsMicro / minuteMicro);
		if (minutes >= 1) examples.push({ kind: 'dictation', minutes });
	}
	for (const group of prices.groups) {
		for (const operation of group.operations) {
			if (examples.length >= MAX_EXAMPLES) return examples;
			if (operation.typicalMicro === null || operation.typicalMicro <= 0) continue;
			const uses = Math.floor(creditsMicro / operation.typicalMicro);
			if (uses < 1) continue;
			examples.push({ kind: 'operation', name: operation.name, appName: group.appName, uses });
		}
	}
	return examples;
}
