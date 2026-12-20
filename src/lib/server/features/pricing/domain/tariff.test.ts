import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { computeCharge } from './charge';
import { publishedTariffOf, tariffVersionOf, type TariffFactors } from './tariff';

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
