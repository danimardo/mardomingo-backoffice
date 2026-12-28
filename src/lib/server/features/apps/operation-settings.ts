// Edición de los parámetros seguros de una operación desde W41 (BE-FR-77; T311). Solo cambia tiempo máximo, tokens de salida,
// temperatura y coste máximo por petición. No cambia el tipo ni el modelo: cambiar el modelo obliga a volver a comprobar la activación
// (`activateOperation`). Exige motivo (C-52), valida por rango, audita en la misma transacción y no toca el estado de activación.
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { immediateTransaction } from '$lib/server/db/tx';
import { recordEntry } from '$lib/server/features/audit';
import { AppError } from '$lib/server/shared/errors';
import { toMicro, toPpm } from '$lib/shared/money';
import { requireReason } from '$lib/server/shared/reason';
import type { AppsDeps } from './service';
import { acceptsReasoningEffort, REASONING_EFFORTS } from './domain/reasoning';
import { appOperations } from './schema';

export const OperationSafeSettings = z.strictObject({
	timeoutMs: z.number().int().min(1000).max(300_000),
	maxOutputTokens: z.number().int().min(1).max(200_000).nullable(),
	temperatureMilli: z.number().int().min(0).max(2000),
	maxCostMicro: z.number().int().positive()
});
export type OperationSafeSettings = z.infer<typeof OperationSafeSettings>;

/** Instantánea de auditoría. Sus claves no contienen «token» (la guarda de auditoría lo tomaría por un secreto). */
function snapshotOf(value: OperationSafeSettings | Record<keyof OperationSafeSettings, unknown>) {
	return {
		tiempoMaximoMs: value.timeoutMs,
		salidaMaxima: value.maxOutputTokens,
		temperaturaMilli: value.temperatureMilli,
		costeMaximoMicro: value.maxCostMicro
	};
}

export interface UpdateOperationSettingsInput {
	readonly actorId: string;
	readonly operationId: string;
	readonly settings: unknown;
	readonly reason: string;
}

/** Guarda los parámetros seguros de la operación. Devuelve el id de la entrada de auditoría (UX-13; C-54). */
export function updateOperationSettings(
	deps: AppsDeps,
	input: UpdateOperationSettingsInput
): string {
	const reason = requireReason(input.reason);
	const parsed = OperationSafeSettings.safeParse(input.settings);
	if (!parsed.success) {
		throw new AppError('VALIDATION_ERROR', { field: 'settings' });
	}
	const next = parsed.data;
	const now = deps.clock.now();
	const entryId = immediateTransaction(deps.db, (tx) => {
		const before = tx
			.select({
				timeoutMs: appOperations.timeoutMs,
				maxOutputTokens: appOperations.maxOutputTokens,
				temperatureMilli: appOperations.temperatureMilli,
				maxCostMicro: appOperations.maxCostMicro
			})
			.from(appOperations)
			.where(eq(appOperations.id, input.operationId))
			.get();
		if (before === undefined) throw new AppError('NOT_FOUND', { field: 'operation' });
		tx.update(appOperations)
			.set({
				timeoutMs: next.timeoutMs,
				maxOutputTokens: next.maxOutputTokens,
				temperatureMilli: next.temperatureMilli,
				maxCostMicro: toMicro(next.maxCostMicro),
				updatedAt: now
			})
			.where(eq(appOperations.id, input.operationId))
			.run();
		return recordEntry(
			tx,
			{
				adminId: input.actorId,
				action: 'apps.operation.settings',
				entity: 'operation',
				entityId: input.operationId,
				before: snapshotOf(before),
				after: snapshotOf(next),
				reason
			},
			{ clock: deps.clock, ids: deps.ids, logger: deps.logger }
		);
	});
	deps.logger.emit('apps.operation.updated', {});
	return entryId;
}

/** Margen propio de una operación en partes por millón (1.500.000 = 1,5); `null` usa `margin_global`. Entre 1,0 y 10,0. */
const MarginOverride = z.number().int().min(1_000_000).max(10_000_000).nullable();

/** Cambia el margen propio de una operación (BE-FR-77): afecta al precio publicado y al cobro desde ese momento. Exige motivo y
 * audita el antes y el después. Va aparte de los parámetros seguros para que «aplicar al grupo» no cambie precios. */
export function updateOperationMargin(
	deps: AppsDeps,
	input: {
		readonly actorId: string;
		readonly operationId: string;
		readonly marginPpm: number | null;
		readonly reason: string;
	}
): string {
	const reason = requireReason(input.reason);
	const parsed = MarginOverride.safeParse(input.marginPpm);
	if (!parsed.success) throw new AppError('VALIDATION_ERROR', { field: 'margin' });
	const next = parsed.data;
	const now = deps.clock.now();
	const entryId = immediateTransaction(deps.db, (tx) => {
		const before = tx
			.select({ marginOverridePpm: appOperations.marginOverridePpm })
			.from(appOperations)
			.where(eq(appOperations.id, input.operationId))
			.get();
		if (before === undefined) throw new AppError('NOT_FOUND', { field: 'operation' });
		tx.update(appOperations)
			.set({ marginOverridePpm: next === null ? null : toPpm(next), updatedAt: now })
			.where(eq(appOperations.id, input.operationId))
			.run();
		return recordEntry(
			tx,
			{
				adminId: input.actorId,
				action: 'apps.operation.margin',
				entity: 'operation',
				entityId: input.operationId,
				before: { margenPpm: before.marginOverridePpm },
				after: { margenPpm: next },
				reason
			},
			{ clock: deps.clock, ids: deps.ids, logger: deps.logger }
		);
	});
	deps.logger.emit('apps.operation.updated', {});
	return entryId;
}

const ReasoningSetting = z.enum(REASONING_EFFORTS).nullable();

/** Cambia el esfuerzo de razonamiento de una operación de chat o de imagen (BE-FR-77); `null` deja de enviarlo. Exige motivo y
 * audita el antes y el después. Va aparte de los parámetros seguros para que «aplicar al grupo» no lo propague. */
export function updateOperationReasoning(
	deps: AppsDeps,
	input: {
		readonly actorId: string;
		readonly operationId: string;
		readonly effort: string | null;
		readonly reason: string;
	}
): string {
	const reason = requireReason(input.reason);
	const parsed = ReasoningSetting.safeParse(input.effort);
	if (!parsed.success) throw new AppError('VALIDATION_ERROR', { field: 'reasoningEffort' });
	const next = parsed.data;
	const now = deps.clock.now();
	const entryId = immediateTransaction(deps.db, (tx) => {
		const before = tx
			.select({ kind: appOperations.kind, reasoningEffort: appOperations.reasoningEffort })
			.from(appOperations)
			.where(eq(appOperations.id, input.operationId))
			.get();
		if (before === undefined) throw new AppError('NOT_FOUND', { field: 'operation' });
		if (next !== null && !acceptsReasoningEffort(before.kind)) {
			throw new AppError('VALIDATION_ERROR', { field: 'reasoningEffort' });
		}
		tx.update(appOperations)
			.set({ reasoningEffort: next, updatedAt: now })
			.where(eq(appOperations.id, input.operationId))
			.run();
		return recordEntry(
			tx,
			{
				adminId: input.actorId,
				action: 'apps.operation.reasoning',
				entity: 'operation',
				entityId: input.operationId,
				before: { razonamiento: before.reasoningEffort },
				after: { razonamiento: next },
				reason
			},
			{ clock: deps.clock, ids: deps.ids, logger: deps.logger }
		);
	});
	deps.logger.emit('apps.operation.updated', {});
	return entryId;
}
