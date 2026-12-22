// Cada estado o tipo guardado en inglés tiene su texto en español.
import { describe, expect, it } from 'vitest';
import {
	bucketKindLabel,
	bucketSourceLabel,
	consumptionStatusLabel,
	invoiceKindLabel,
	movementTypeLabel,
	paymentStatusLabel
} from './labels';
import { AI_STATUSES } from '$lib/server/features/ai/schema';
import { BUCKET_KINDS, BUCKET_SOURCES, MOVEMENT_TYPES } from '$lib/server/features/credits/schema';
import { INVOICE_KINDS } from '$lib/server/features/invoicing/schema';
import { PAYMENT_STATUSES } from '$lib/server/features/payments/schema';

describe('etiquetas en español', () => {
	it.each([
		['movimiento', MOVEMENT_TYPES, movementTypeLabel],
		['pago', PAYMENT_STATUSES, paymentStatusLabel],
		['factura', INVOICE_KINDS, invoiceKindLabel],
		['bolsa', BUCKET_KINDS, bucketKindLabel],
		['origen de bolsa', BUCKET_SOURCES, bucketSourceLabel],
		['consumo', AI_STATUSES, consumptionStatusLabel]
	])('todos los valores de %s se traducen', (_name, values, label) => {
		for (const value of values) expect(label(value)).not.toBe(value);
	});

	it('un saldo anulado no se presenta como liquidación de deuda', () => {
		expect(movementTypeLabel('forfeit')).toBe('Saldo anulado');
	});
});
