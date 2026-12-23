// Máximo de cargo que fija la app para una petición (BE-FR-106). Puro, en microcréditos enteros.

/** La estimación por lo alto no cabe en el máximo: se rechaza antes de llamar al proveedor. */
export function exceedsRequestLimit(
	estimateMicro: number,
	maxChargeMicro: number | undefined
): boolean {
	return maxChargeMicro !== undefined && estimateMicro > maxChargeMicro;
}

/** El cargo que se intenta cobrar y lo que asume el propietario por superar el máximo. */
export function applyRequestLimit(
	chargeMicro: number,
	maxChargeMicro: number | undefined
): { readonly chargeMicro: number; readonly limitAbsorbedMicro: number } {
	const capped = maxChargeMicro === undefined ? chargeMicro : Math.min(chargeMicro, maxChargeMicro);
	return { chargeMicro: capped, limitAbsorbedMicro: chargeMicro - capped };
}
