import { describe, expect, it } from 'vitest';
import { balanceReasonOf } from './balance-reason';

describe('balanceReasonOf (LV-FR-06)', () => {
	it('con deuda abierta, el motivo es debt', () => {
		expect(
			balanceReasonOf({ reason: 'debt_open', totalMicro: 0, reservedMicro: 0, requiredMicro: 10 })
		).toBe('debt');
	});

	it('con saldo suficiente pero reservado por otras peticiones, el motivo es reserve (transitorio)', () => {
		expect(
			balanceReasonOf({
				reason: 'insufficient_balance',
				totalMicro: 100,
				reservedMicro: 95,
				requiredMicro: 50
			})
		).toBe('reserve');
	});

	it('sin saldo total suficiente, el motivo es balance (definitivo), con o sin reservas', () => {
		expect(
			balanceReasonOf({
				reason: 'insufficient_balance',
				totalMicro: 10,
				reservedMicro: 0,
				requiredMicro: 50
			})
		).toBe('balance');
		expect(
			balanceReasonOf({
				reason: 'insufficient_balance',
				totalMicro: 40,
				reservedMicro: 30,
				requiredMicro: 50
			})
		).toBe('balance');
	});

	it('sin reservas y con saldo total suficiente (rechazo por saldo mínimo), el motivo es balance', () => {
		expect(
			balanceReasonOf({
				reason: 'insufficient_balance',
				totalMicro: 100,
				reservedMicro: 0,
				requiredMicro: 50
			})
		).toBe('balance');
	});
});
