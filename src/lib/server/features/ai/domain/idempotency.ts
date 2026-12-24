// Máquina de idempotencia de las operaciones (BE-FR-81 CA1–CA2, BE-FR-105, D-12, FR-058; T159). Puro: decide según las
// operaciones anteriores con la misma clave. No mira el cuerpo de la petición.
import type { OperationStatus } from './operation-state';

export interface KeyOperation {
	readonly status: OperationStatus;
	readonly createdAt: number;
	readonly operationId: string;
	/** Reservó saldo: es una ejecución de pago. Las repeticiones gratuitas y los rechazos no reservan. */
	readonly paid: boolean;
	readonly chargedMicro: number;
}

export type IdempotencyDecision =
	| { readonly action: 'run'; readonly replayOfUndelivered: false }
	| {
			readonly action: 'run';
			readonly replayOfUndelivered: true;
			readonly originalChargedMicro: number;
	  }
	| { readonly action: 'in_progress' }
	| { readonly action: 'duplicate'; readonly operationId: string; readonly chargedMicro: number };

/** La ejecución de pago de la cadena: se retrocede mientras cada salto quepa en la ventana, hasta la primera que reservó. */
function originOf(history: readonly KeyOperation[], windowMs: number): KeyOperation | undefined {
	let newer: KeyOperation | undefined;
	for (const operation of history) {
		if (newer !== undefined && newer.createdAt - operation.createdAt > windowMs) return undefined;
		if (operation.paid) return operation;
		newer = operation;
	}
	return undefined;
}

/**
 * `history` son las operaciones de la clave, de la más reciente a la más antigua. Sin clave, o sin operación previa dentro de la
 * ventana, la petición se ejecuta. Con una en curso, `REQUEST_IN_PROGRESS`. Ya entregada (`ok`), `DUPLICATE_REQUEST` sin volver
 * a ejecutarla. Si la ejecución de pago quedó `undelivered` y aún no hay entrega, se ejecuta de nuevo sin cobro, aunque
 * repeticiones intermedias hayan fallado. En otro caso, se ejecuta con normalidad. Los importes son siempre los del cargo
 * original.
 */
export function decideIdempotency(input: {
	readonly key: string | null;
	readonly history: readonly KeyOperation[];
	readonly now: number;
	readonly windowMs: number;
}): IdempotencyDecision {
	const { key, history, now, windowMs } = input;
	const last = history[0];
	if (key === null || last === undefined || now - last.createdAt > windowMs) {
		return { action: 'run', replayOfUndelivered: false };
	}
	if (last.status === 'in_progress') return { action: 'in_progress' };
	const origin = originOf(history, windowMs);
	const originalChargedMicro = origin?.chargedMicro ?? last.chargedMicro;
	if (last.status === 'ok') {
		return {
			action: 'duplicate',
			operationId: last.operationId,
			chargedMicro: originalChargedMicro
		};
	}
	if (origin?.status === 'undelivered' || last.status === 'undelivered') {
		return { action: 'run', replayOfUndelivered: true, originalChargedMicro };
	}
	return { action: 'run', replayOfUndelivered: false };
}
