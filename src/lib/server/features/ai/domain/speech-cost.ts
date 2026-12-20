// Coste de una operación de voz (spec 002, LV-FR-17; T040). Puro. El proveedor factura por caracteres y la tarifa se guarda por
// 1.000 caracteres en micro-USD (`tts_*_price_per_1k_chars_usd`); se redondea hacia arriba para no cobrar de menos.

export function speechCostMicroUsd(input: {
	readonly characters: number;
	readonly pricePer1kCharsMicroUsd: number;
}): number {
	return Math.ceil((input.characters * input.pricePer1kCharsMicroUsd) / 1000);
}
