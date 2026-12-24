// Cifras de la compra (W20): créditos por euro, créditos de la bonificación y paquete destacado.
import { describe, expect, it } from 'vitest';
import { bestPackId, bonusCreditsMicro, formatCreditsPerEuro, formatEuros } from './format';

describe('formatCreditsPerEuro', () => {
	it('divide los créditos (bonificación incluida) entre los euros del paquete', () => {
		expect(formatCreditsPerEuro(1000, 10_500_000_000, 'es-ES')).toBe('1.050');
		expect(formatCreditsPerEuro(2500, 27_500_000_000, 'es-ES')).toBe('1.100');
	});

	it('sin precio no hay cifra', () => {
		expect(formatCreditsPerEuro(0, 1_000_000, 'es-ES')).toBe('');
	});
});

describe('bonusCreditsMicro', () => {
	it('separa la parte regalada de los créditos del paquete', () => {
		expect(bonusCreditsMicro(10_500_000_000, 5)).toBe(500_000_000);
		expect(bonusCreditsMicro(27_500_000_000, 10)).toBe(2_500_000_000);
	});

	it('sin bonificación es cero', () => {
		expect(bonusCreditsMicro(5_000_000_000, 0)).toBe(0);
	});
});

describe('bestPackId', () => {
	it('destaca el de mayor bonificación y, con empate, el primero', () => {
		expect(
			bestPackId([
				{ id: 'a', bonusPct: 0 },
				{ id: 'b', bonusPct: 10 },
				{ id: 'c', bonusPct: 10 }
			])
		).toBe('b');
	});

	it('sin ninguna bonificación no destaca ninguno', () => {
		expect(bestPackId([{ id: 'a', bonusPct: 0 }])).toBeNull();
		expect(bestPackId([])).toBeNull();
	});
});

describe('formatEuros', () => {
	it('separa los millares también en los importes de cuatro cifras', () => {
		expect(formatEuros(500_000, 'es-ES')).toBe('5.000,00\u00a0€');
	});
});

describe('[ID-FR-006] euros según el idioma', () => {
	it.each([
		['es-ES', '5.000,00 €'],
		['en-GB', '€5,000.00'],
		['en-US', '€5,000.00'],
		['de-DE', '5.000,00 €'],
		['hi-IN', '€5,000.00']
	])('%s', (tag, expected) => {
		expect(formatEuros(500_000, tag).replace(/\s/g, ' ')).toBe(expected);
	});
});
