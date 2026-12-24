// Formato de importes en créditos para servidor, cliente y emails (BE-FR-22; D-07; T120). Puro: sin I/O ni fechas. Los
// importes entran en micro-créditos (µc) y el resultado es texto ya redondeado.
import { MICRO_PER_CREDIT } from '$lib/shared/money';

const MINUS = '−';
const BELOW_TENTH = 0.1;

/** Cifra con los millares agrupados también en los números de cuatro cifras, que es-ES no agrupa por defecto. */
function numberOf(value: number, tag: string, maximumFractionDigits: number): string {
	return new Intl.NumberFormat(tag, {
		useGrouping: 'always',
		minimumFractionDigits: 0,
		maximumFractionDigits
	}).format(value);
}

/**
 * Texto de un importe en créditos con la etiqueta de formato dada: 10 o más, sin decimales; entre 0,1 y 10, con un
 * decimal; cero, «0»; menos de 0,1 (sin ser cero), «< 0,1». Los negativos llevan el signo U+2212 delante del mismo formato.
 */
export function formatCredits(micro: number, formatTag: string): string {
	const credits = micro / MICRO_PER_CREDIT;
	const sign = credits < 0 ? MINUS : '';
	const size = Math.abs(credits);
	if (size === 0) return numberOf(0, formatTag, 0);
	if (size < BELOW_TENTH) return `${sign}< ${numberOf(BELOW_TENTH, formatTag, 1)}`;
	return `${sign}${numberOf(size, formatTag, size < 10 ? 1 : 0)}`;
}

/** La cantidad que se lee en `formatCredits`, sin signo, para elegir la forma plural del texto que la acompaña. */
export function creditsPluralCount(micro: number): number {
	const size = Math.abs(micro / MICRO_PER_CREDIT);
	if (size < BELOW_TENTH) return size === 0 ? 0 : BELOW_TENTH;
	return size < 10 ? Math.round(size * 10) / 10 : Math.round(size);
}
