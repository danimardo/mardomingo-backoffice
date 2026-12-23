// Máquina de idempotencia de las operaciones (BE-FR-81 CA1–CA2, BE-FR-105; D-12, FR-058; T159). Una clave repetida dentro de la
// ventana se trata según la cadena de esa clave. Fuera de la ventana, o sin clave, la petición es independiente.
import { describe, expect, it } from 'vitest';
import { decideIdempotency, type KeyOperation } from './idempotency';

const WINDOW_MS = 10 * 60 * 1000;
const NOW = 2_000_000_000;
const RUN = { action: 'run', replayOfUndelivered: false } as const;

function row(
	status: KeyOperation['status'],
	options: { ageMs?: number; paid?: boolean; charged?: number; id?: string } = {}
): KeyOperation {
	return {
		status,
		createdAt: NOW - (options.ageMs ?? 60_000),
		operationId: options.id ?? 'aio_1',
		paid: options.paid ?? false,
		chargedMicro: options.charged ?? 0
	};
}

function decide(history: readonly KeyOperation[], key: string | null = 'k1') {
	return decideIdempotency({ key, history, now: NOW, windowMs: WINDOW_MS });
}

describe('decideIdempotency', () => {
	it('[BE-FR-81/CA2] sin clave, la petición es independiente', () => {
		expect(decide([row('ok', { paid: true })], null)).toEqual(RUN);
	});

	it('sin una operación previa con esa clave, se ejecuta', () => {
		expect(decide([])).toEqual(RUN);
	});

	it('la última fila en curso devuelve REQUEST_IN_PROGRESS', () => {
		expect(decide([row('in_progress', { paid: true })])).toEqual({ action: 'in_progress' });
	});

	it('una operación ya entregada devuelve DUPLICATE_REQUEST con su id y lo cobrado', () => {
		expect(decide([row('ok', { paid: true, charged: 776 })])).toEqual({
			action: 'duplicate',
			operationId: 'aio_1',
			chargedMicro: 776
		});
	});

	it('tras undelivered se ejecuta de nuevo sin cobro e informa del cargo original', () => {
		expect(decide([row('undelivered', { paid: true, charged: 776 })])).toEqual({
			action: 'run',
			replayOfUndelivered: true,
			originalChargedMicro: 776
		});
	});

	it('una repetición gratuita entregada responde duplicada con el cargo original, no 0', () => {
		expect(
			decide([
				row('ok', { id: 'aio_2' }),
				row('undelivered', { ageMs: 120_000, paid: true, charged: 776 })
			])
		).toEqual({ action: 'duplicate', operationId: 'aio_2', chargedMicro: 776 });
	});

	it('mientras no haya entrega, una repetición fallida, cancelada, rechazada o interrumpida sigue siendo gratuita', () => {
		for (const status of ['provider_error', 'cancelled', 'interrupted', 'rejected'] as const) {
			expect(
				decide([row(status), row('undelivered', { ageMs: 120_000, paid: true, charged: 776 })])
			).toEqual({ action: 'run', replayOfUndelivered: true, originalChargedMicro: 776 });
		}
	});

	it('la cadena informa del cargo original aunque este sea anterior a la ventana', () => {
		expect(
			decide([
				row('provider_error', { ageMs: 60_000 }),
				row('undelivered', { ageMs: WINDOW_MS }),
				row('undelivered', { ageMs: WINDOW_MS * 2, paid: true, charged: 776 })
			])
		).toEqual({ action: 'run', replayOfUndelivered: true, originalChargedMicro: 776 });
	});

	it('un salto mayor que la ventana corta la cadena', () => {
		expect(
			decide([
				row('rejected'),
				row('undelivered', { ageMs: WINDOW_MS * 2, paid: true, charged: 776 })
			])
		).toEqual(RUN);
	});

	it('tras un fallo, cancelación, interrupción o rechazo sin cargo, se ejecuta con normalidad', () => {
		for (const status of ['provider_error', 'cancelled', 'interrupted'] as const) {
			expect(decide([row(status, { paid: true })])).toEqual(RUN);
		}
		expect(decide([row('rejected')])).toEqual(RUN);
	});

	it('una repetición no entregada sin su ejecución de pago sigue siendo gratuita', () => {
		expect(decide([row('undelivered')])).toEqual({
			action: 'run',
			replayOfUndelivered: true,
			originalChargedMicro: 0
		});
	});

	it('fuera de la ventana, la clave ya no cuenta', () => {
		expect(decide([row('ok', { ageMs: WINDOW_MS + 1, paid: true })])).toEqual(RUN);
	});
});
