// Tarifa publicada (spec 002, LV-FR-12; B-05). Puro: es el precio por millón de tokens que ve el cliente, derivado de los
// precios del catálogo y de la misma fórmula del cobro (`computeCharge`), con el redondeo siempre al alza. Con ella una app
// calcula «costará unos X créditos» y su tope sin adivinar. Se toma el precio más caro entre el modelo principal y sus
// respaldos para cada dirección (entrada y salida), de modo que el cobro por catálogo nunca supera lo publicado.
import { computeCharge, type ChargeInput } from './charge';
import type { ModelPrice } from './estimate';

export type TariffFactors = Omit<ChargeInput, 'costMicroUsd'>;

export interface PublishedTariff {
	/** Créditos (µc) por millón de tokens de entrada. */
	readonly inputPerMTokMicro: number;
	/** Créditos (µc) por millón de tokens de salida. */
	readonly outputPerMTokMicro: number;
	/**
	 * Máximo que puede sumar el redondeo de un cobro: el coste en micro-USD se redondea al alza, y un µUSD vale esto en µc.
	 * El cobro por catálogo no supera `tokens × tarifa` más este margen.
	 */
	readonly roundingMicro: number;
}

/** Tarifa publicada de una operación de voz (spec 002, LV-FR-17): créditos por cada 1.000 caracteres sintetizados. */
export interface PublishedSpeechTariff {
	readonly perThousandCharsMicro: number;
	/** Máximo que puede sumar el redondeo de un cobro (un µUSD en µc), como en el texto. */
	readonly roundingMicro: number;
}

/** Tarifa de voz con la misma fórmula del cobro: la tarifa del proveedor por 1.000 caracteres, con su comisión, tipo y margen. */
export function publishedSpeechTariffOf(
	pricePer1kCharsMicroUsd: number,
	factors: TariffFactors
): PublishedSpeechTariff {
	return {
		perThousandCharsMicro: computeCharge({ ...factors, costMicroUsd: pricePer1kCharsMicroUsd }),
		roundingMicro: computeCharge({ ...factors, costMicroUsd: 1 })
	};
}

/** Tarifa de una operación a partir de los precios de sus modelos; `null` si no hay ningún precio conocido. */
export function publishedTariffOf(
	prices: readonly ModelPrice[],
	factors: TariffFactors
): PublishedTariff | null {
	if (prices.length === 0) return null;
	const inputMicroUsd = Math.max(...prices.map((price) => price.inputPerMTokMicroUsd));
	const outputMicroUsd = Math.max(...prices.map((price) => price.outputPerMTokMicroUsd));
	return {
		inputPerMTokMicro: computeCharge({ ...factors, costMicroUsd: inputMicroUsd }),
		outputPerMTokMicro: computeCharge({ ...factors, costMicroUsd: outputMicroUsd }),
		roundingMicro: computeCharge({ ...factors, costMicroUsd: 1 })
	};
}

/** Versión de una tabla de tarifas: un resumen estable (FNV-1a de 32 bits) que cambia solo si cambia algún precio. */
export function tariffVersionOf(
	tariffs: Readonly<Record<string, PublishedTariff | PublishedSpeechTariff>>
): string {
	const canonical = Object.keys(tariffs)
		.sort()
		.map((key) => {
			const tariff = tariffs[key];
			if (tariff !== undefined && 'perThousandCharsMicro' in tariff) {
				return `${key}:s:${String(tariff.perThousandCharsMicro)}:${String(tariff.roundingMicro)}`;
			}
			return `${key}:${String(tariff?.inputPerMTokMicro)}:${String(tariff?.outputPerMTokMicro)}:${String(tariff?.roundingMicro)}`;
		})
		.join('|');
	let hash = 0x811c9dc5;
	for (let i = 0; i < canonical.length; i++) {
		hash ^= canonical.charCodeAt(i);
		hash = Math.imul(hash, 0x01000193) >>> 0;
	}
	return hash.toString(16).padStart(8, '0');
}
