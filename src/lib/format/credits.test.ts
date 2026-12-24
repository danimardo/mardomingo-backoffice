// Formato de los importes en créditos (BE-FR-22; SC-007; D-07; T120). Los ejemplos de BE-FR-22 son fixtures exactos. El
// signo menos es U+2212, como en la especificación.
import { describe, expect, it } from 'vitest';
import { creditsPluralCount, formatCredits } from './credits';
import { computeCharge } from '$lib/server/features/pricing/domain/charge';

describe('formatCredits', () => {
	it('los ejemplos de BE-FR-22 salen exactos (D-07)', () => {
		expect(formatCredits(776_480, 'es-ES')).toBe('0,8');
		expect(formatCredits(3_680_000, 'es-ES')).toBe('3,7');
		expect(formatCredits(58_236_000, 'es-ES')).toBe('58');
		expect(formatCredits(-3_236_000, 'es-ES')).toBe('−3,2');
	});

	it('a partir de 10 créditos no muestra decimales', () => {
		expect(formatCredits(10_000_000, 'es-ES')).toBe('10');
		expect(formatCredits(58_236_000, 'es-ES')).toBe('58');
		expect(formatCredits(4_996_764_000, 'es-ES')).toBe('4.997');
		expect(formatCredits(12_345_000_000, 'es-ES')).toBe('12.345');
	});

	it('entre 0,1 y 10 muestra un decimal', () => {
		expect(formatCredits(100_000, 'es-ES')).toBe('0,1');
		expect(formatCredits(1_500_000, 'es-ES')).toBe('1,5');
		expect(formatCredits(9_400_000, 'es-ES')).toBe('9,4');
	});

	it('un importe positivo menor que 0,1 se muestra como «< 0,1»', () => {
		expect(formatCredits(1, 'es-ES')).toBe('< 0,1');
		expect(formatCredits(99_999, 'es-ES')).toBe('< 0,1');
	});

	it('cero se muestra como 0', () => {
		expect(formatCredits(0, 'es-ES')).toBe('0');
	});

	it('los negativos llevan el signo menos U+2212 delante del mismo formato', () => {
		expect(formatCredits(-1_000_000_000, 'es-ES')).toBe('−1.000');
		expect(formatCredits(-12_000_000_000, 'es-ES')).toBe('−12.000');
		expect(formatCredits(-50_000, 'es-ES')).toBe('−< 0,1');
	});

	it('usa coma decimal y separa los millares también en los números de cuatro cifras', () => {
		expect(formatCredits(1_234_567_000, 'es-ES')).toBe('1.235');
		expect(formatCredits(1_234_567_000_000, 'es-ES')).toBe('1.234.567');
	});
});

describe('[ID-FR-006] formatCredits según el idioma', () => {
	it.each([
		['es-ES', '12.345', '1,5', '< 0,1'],
		['en-GB', '12,345', '1.5', '< 0.1'],
		['en-US', '12,345', '1.5', '< 0.1'],
		['de-DE', '12.345', '1,5', '< 0,1'],
		['hi-IN', '12,345', '1.5', '< 0.1']
	])('%s', (tag, thousands, decimal, small) => {
		expect(formatCredits(12_345_000_000, tag)).toBe(thousands);
		expect(formatCredits(1_500_000, tag)).toBe(decimal);
		expect(formatCredits(1, tag)).toBe(small);
	});

	it('hindi agrupa en lakhs', () => {
		expect(formatCredits(1_234_567_000_000, 'hi-IN')).toBe('12,34,567');
	});
});

describe('[ID-FR-007] cantidad para elegir el plural', () => {
	it.each([
		[0, 0],
		[1, 0.1],
		[1_000_000, 1],
		[-1_000_000, 1],
		[960_000, 1],
		[1_500_000, 1.5],
		[9_990_000, 10],
		[1_000_000_000, 1000]
	])('%i µc se lee como %d', (micro, count) => {
		expect(creditsPluralCount(micro)).toBe(count);
	});
});

describe('regresión de extremo a extremo: cobro y formato (T143, D-07)', () => {
	const DEFAULTS = {
		providerFeePpm: 55_000,
		fxUsdEurPpm: 920_000,
		marginPpm: 2_000_000,
		creditsPerEurUsage: 1000
	};

	it('los cuatro importes de D-07 salen como en BE-FR-22 desde el coste real', () => {
		const fix = computeCharge({ costMicroUsd: 400, ...DEFAULTS });
		const transcription = computeCharge({ costMicroUsd: 2_000, ...DEFAULTS, providerFeePpm: 0 });
		const prompt = computeCharge({ costMicroUsd: 30_000, ...DEFAULTS });
		// Saldo 55 créditos menos el cobro de 58,236 créditos: −3,236 créditos.
		const balance = 55_000_000 - prompt;

		expect(
			[fix, transcription, prompt, balance].map((micro) => formatCredits(micro, 'es-ES'))
		).toEqual(['0,8', '3,7', '58', '−3,2']);
	});
});
