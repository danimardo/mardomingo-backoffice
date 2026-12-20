import { describe, expect, it } from 'vitest';
import { effectiveOutputCap } from './output-cap';

describe('effectiveOutputCap (LV-FR-05)', () => {
	it('sin valor pedido, vale el tope de la operación', () => {
		expect(
			effectiveOutputCap({ requested: undefined, operationCap: 4000, defaultCap: 4096 })
		).toEqual({
			ok: true,
			reserveTokens: 4000,
			providerMaxTokens: 4000
		});
	});

	it('sin valor pedido ni tope de operación, reserva con el valor por defecto y no limita al proveedor', () => {
		expect(
			effectiveOutputCap({ requested: undefined, operationCap: null, defaultCap: 4096 })
		).toEqual({
			ok: true,
			reserveTokens: 4096,
			providerMaxTokens: undefined
		});
	});

	it('un valor menor o igual que el de la operación se respeta y reduce la reserva', () => {
		expect(effectiveOutputCap({ requested: 2500, operationCap: 4000, defaultCap: 4096 })).toEqual({
			ok: true,
			reserveTokens: 2500,
			providerMaxTokens: 2500
		});
		expect(effectiveOutputCap({ requested: 4000, operationCap: 4000, defaultCap: 4096 }).ok).toBe(
			true
		);
	});

	it('un valor mayor que el de la operación se rechaza por el campo maxOutputTokens', () => {
		expect(effectiveOutputCap({ requested: 4001, operationCap: 4000, defaultCap: 4096 })).toEqual({
			ok: false,
			field: 'maxOutputTokens'
		});
	});

	it('sin tope de operación el techo es el valor por defecto', () => {
		expect(effectiveOutputCap({ requested: 4096, operationCap: null, defaultCap: 4096 }).ok).toBe(
			true
		);
		expect(effectiveOutputCap({ requested: 4097, operationCap: null, defaultCap: 4096 }).ok).toBe(
			false
		);
	});

	it('rechaza valores que no son enteros positivos', () => {
		for (const requested of [0, -1, 1.5, Number.NaN]) {
			expect(effectiveOutputCap({ requested, operationCap: 4000, defaultCap: 4096 }).ok).toBe(
				false
			);
		}
	});
});
