// Ejemplos por paquete de la página de precios (BE-FR-113): salen de los datos, redondean hacia abajo y sin datos no hay.
import { describe, expect, it } from 'vitest';
import { packExamples } from './price-examples';

const operation = (name: string, typicalMicro: number | null) => ({
	name,
	typicalMicro,
	source: null
});

const prices = {
	groups: [
		{
			appName: 'App',
			operations: [
				operation('Sin datos', null),
				operation('Gratis', 0),
				operation('Cara', 5_000_000_000),
				operation('Corregir', 3_000_000),
				operation('Resumir', 7_000_000),
				operation('Traducir', 9_000_000)
			]
		}
	],
	examples: { dictationMinuteMicro: 2_000_000, hoursPerPack5EurTenths: null }
};

describe('packExamples', () => {
	it('da como mucho tres ejemplos, el dictado primero, redondeando hacia abajo', () => {
		expect(packExamples(1_000_000_000, prices)).toStrictEqual([
			{ kind: 'dictation', minutes: 500 },
			{ kind: 'operation', name: 'Corregir', appName: 'App', uses: 333 },
			{ kind: 'operation', name: 'Resumir', appName: 'App', uses: 142 }
		]);
	});

	it('sin costes publicados no inventa ejemplos', () => {
		expect(
			packExamples(1_000_000_000, {
				groups: [],
				examples: { dictationMinuteMicro: null, hoursPerPack5EurTenths: null }
			})
		).toStrictEqual([]);
	});

	it('un paquete que no llega a un uso no lo anuncia', () => {
		expect(packExamples(1_000_000, prices)).toStrictEqual([]);
	});
});
