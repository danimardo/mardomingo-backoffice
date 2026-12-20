// Tope de salida de una petición de chat (spec 002, LV-FR-05; B-06). Puro. La reserva usa la entrada real más este tope:
// con 16 peticiones en vuelo, reservar siempre el máximo de la operación dejaría sin saldo disponible a quien tiene de
// sobra para el trabajo entero. Un tope mayor que el de la operación se rechaza: no puede subir lo que fija la administración.

export interface OutputCapInput {
	/** `maxOutputTokens` de la petición (opcional). */
	readonly requested: number | undefined;
	/** `maxOutputTokens` de la operación (`null` si no tiene). */
	readonly operationCap: number | null;
	/** Valor con el que se estima la reserva cuando la operación no fija tope. */
	readonly defaultCap: number;
}

export type OutputCapResult =
	| {
			readonly ok: true;
			/** Tokens de salida con los que se calcula la reserva. */
			readonly reserveTokens: number;
			/** Tope que se envía al proveedor (`undefined` si no hay ninguno). */
			readonly providerMaxTokens: number | undefined;
	  }
	| { readonly ok: false; readonly field: 'maxOutputTokens' };

export function effectiveOutputCap(input: OutputCapInput): OutputCapResult {
	const ceiling = input.operationCap ?? input.defaultCap;
	if (input.requested === undefined) {
		return {
			ok: true,
			reserveTokens: ceiling,
			providerMaxTokens: input.operationCap ?? undefined
		};
	}
	if (!Number.isInteger(input.requested) || input.requested < 1 || input.requested > ceiling) {
		return { ok: false, field: 'maxOutputTokens' };
	}
	return { ok: true, reserveTokens: input.requested, providerMaxTokens: input.requested };
}
