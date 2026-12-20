import { describe, expect, it } from 'vitest';
import { speechCostMicroUsd } from './speech-cost';

describe('speechCostMicroUsd', () => {
	it('mil caracteres cuestan exactamente la tarifa', () => {
		expect(speechCostMicroUsd({ characters: 1000, pricePer1kCharsMicroUsd: 15_000 })).toBe(15_000);
	});

	it('redondea hacia arriba la fracción de micro-USD', () => {
		expect(speechCostMicroUsd({ characters: 1, pricePer1kCharsMicroUsd: 15_000 })).toBe(15);
		expect(speechCostMicroUsd({ characters: 1, pricePer1kCharsMicroUsd: 1 })).toBe(1);
	});

	it('sin caracteres o sin tarifa, no cuesta nada', () => {
		expect(speechCostMicroUsd({ characters: 0, pricePer1kCharsMicroUsd: 15_000 })).toBe(0);
		expect(speechCostMicroUsd({ characters: 500, pricePer1kCharsMicroUsd: 0 })).toBe(0);
	});
});
