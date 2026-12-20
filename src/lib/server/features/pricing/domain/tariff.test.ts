import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { computeCharge } from './charge';
import {
	publishedSpeechTariffOf,
	publishedTariffOf,
	tariffVersionOf,
	type TariffFactors
} from './tariff';

const FACTORS: TariffFactors = {
	providerFeePpm: 55_000,
	fxUsdEurPpm: 920_000,
	marginPpm: 2_000_000,
	creditsPerEurUsage: 1_000
};

/** Coste en µUSD de los tokens con un precio (como `ai` lo calcula: hacia arriba). */
function costMicroUsd(
	tokens: { input: number; output: number },
	price: { in: number; out: number }
) {
	return Math.ceil((tokens.input * price.in + tokens.output * price.out) / 1_000_000);
}

describe('publishedTariffOf (LV-FR-12)', () => {
	it('sin precios de modelo no publica tarifa (no inventa precio)', () => {
		expect(publishedTariffOf([], FACTORS)).toBeNull();
	});

	it('es el cobro de un millón de tokens con la misma fórmula, y toma el modelo más caro por dirección', () => {
		const tariff = publishedTariffOf(
			[
				{ inputPerMTokMicroUsd: 250_000, outputPerMTokMicroUsd: 2_000_000 },
				{ inputPerMTokMicroUsd: 1_000_000, outputPerMTokMicroUsd: 1_000_000 }
			],
			FACTORS
		);

		expect(tariff).toEqual({
			inputPerMTokMicro: computeCharge({ ...FACTORS, costMicroUsd: 1_000_000 }),
			outputPerMTokMicro: computeCharge({ ...FACTORS, costMicroUsd: 2_000_000 }),
			roundingMicro: computeCharge({ ...FACTORS, costMicroUsd: 1 })
		});
	});

	it('propiedad: el cobro por catálogo nunca supera tokens × tarifa más el redondeo publicado', () => {
		const price = fc.record({
			in: fc.integer({ min: 0, max: 50_000_000 }),
			out: fc.integer({ min: 0, max: 200_000_000 })
		});
		fc.assert(
			fc.property(
				price,
				fc.integer({ min: 0, max: 2_000_000 }),
				fc.integer({ min: 0, max: 200_000 }),
				fc.integer({ min: 1_000_000, max: 4_000_000 }),
				(p, inputTokens, outputTokens, marginPpm) => {
					const factors = { ...FACTORS, marginPpm };
					const tariff = publishedTariffOf(
						[{ inputPerMTokMicroUsd: p.in, outputPerMTokMicroUsd: p.out }],
						factors
					);
					if (tariff === null) throw new Error('debía haber tarifa');
					const charge = computeCharge({
						...factors,
						costMicroUsd: costMicroUsd({ input: inputTokens, output: outputTokens }, p)
					});
					const bound =
						(inputTokens * tariff.inputPerMTokMicro + outputTokens * tariff.outputPerMTokMicro) /
						1_000_000;
					expect(charge).toBeLessThanOrEqual(Math.ceil(bound) + tariff.roundingMicro);
				}
			),
			{ numRuns: 300 }
		);
	});
});

describe('tariffVersionOf', () => {
	const a = { inputPerMTokMicro: 10, outputPerMTokMicro: 20, roundingMicro: 2 };

	it('es estable y no depende del orden de las claves', () => {
		expect(tariffVersionOf({ x: a, y: a })).toBe(tariffVersionOf({ y: a, x: a }));
		expect(tariffVersionOf({ x: a })).toMatch(/^[0-9a-f]{8}$/);
	});

	it('cambia cuando cambia cualquier precio', () => {
		expect(tariffVersionOf({ x: a })).not.toBe(
			tariffVersionOf({ x: { ...a, outputPerMTokMicro: 21 } })
		);
	});
});

describe('publishedSpeechTariffOf (LV-FR-17)', () => {
	it('es el cobro de 1.000 caracteres con la misma fórmula, y el redondeo es el de un micro-USD', () => {
		const tariff = publishedSpeechTariffOf(20_000, FACTORS);

		expect(tariff.perThousandCharsMicro).toBe(computeCharge({ ...FACTORS, costMicroUsd: 20_000 }));
		expect(tariff.roundingMicro).toBe(computeCharge({ ...FACTORS, costMicroUsd: 1 }));
	});

	it('el cobro real nunca supera caracteres × tarifa más el redondeo', () => {
		fc.assert(
			fc.property(
				fc.integer({ min: 1, max: 20_000 }),
				fc.integer({ min: 1, max: 200_000 }),
				(characters, price) => {
					const tariff = publishedSpeechTariffOf(price, FACTORS);
					const real = computeCharge({
						...FACTORS,
						costMicroUsd: Math.ceil((characters * price) / 1000)
					});
					expect(real).toBeLessThanOrEqual(
						Math.ceil((characters * tariff.perThousandCharsMicro) / 1000) + tariff.roundingMicro
					);
				}
			)
		);
	});

	it('la versión cambia con la tarifa de voz y no mezcla una de voz con una de texto igual', () => {
		const speech = publishedSpeechTariffOf(20_000, FACTORS);
		const changed = publishedSpeechTariffOf(30_000, FACTORS);
		expect(tariffVersionOf({ v: speech })).not.toBe(tariffVersionOf({ v: changed }));
		expect(tariffVersionOf({ v: speech })).toBe(tariffVersionOf({ v: { ...speech } }));
	});
});
