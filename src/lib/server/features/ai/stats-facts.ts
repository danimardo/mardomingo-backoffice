// Operaciones de IA de un periodo para las estadísticas (BE-FR-54; T318–T319). Solo lectura de `ai_operations`, con lo que cada métrica
// necesita: estado, coste del proveedor, lo cobrado, lo absorbido y por qué, si usó respaldo y si se truncó. La conversión a euros la
// hace la capa que llama, con el tipo de `pricing`.
import { and, asc, eq, gt, gte, isNotNull, lte, sql } from 'drizzle-orm';
import type { Db } from '$lib/server/db/client';
import { civilDateOf } from '$lib/shared/dates';
import { toEpochMs } from '$lib/shared/time';
import { toMicroUsd } from '$lib/shared/money';
import { operationKeysOf } from '$lib/server/features/apps';
import { aiOperations } from './schema';

export interface OperationStatsFact {
	readonly date: string;
	readonly appId: string;
	/** Clave de la operación dentro de su app (p. ej. `improve`), para agrupar y filtrar (T320). */
	readonly operationKey: string;
	/** Usuario que la lanzó; nulo solo tras la anonimización a los 24 meses. */
	readonly userId: string | null;
	readonly status: string;
	readonly costMicroUsd: number;
	readonly chargedMicro: number;
	readonly absorbedMicro: number;
	readonly absorbedReason: string | null;
	/** Lo que superó el máximo de la petición (BE-FR-106): puede coincidir con otra causa en la misma operación. */
	readonly limitAbsorbedMicro: number;
	readonly usedFallback: boolean;
	readonly truncated: boolean;
	readonly fxRateId: string | null;
}

export function operationStatsBetween(
	db: Pick<Db, 'select'>,
	input: { readonly fromMs: number; readonly toMs: number }
): OperationStatsFact[] {
	const rows = db
		.select({
			createdAt: aiOperations.createdAt,
			appId: aiOperations.appId,
			appOperationId: aiOperations.appOperationId,
			userId: aiOperations.userId,
			status: aiOperations.status,
			costMicroUsd: aiOperations.costMicroUsd,
			chargedMicro: aiOperations.chargedMicro,
			absorbedMicro: aiOperations.absorbedMicro,
			absorbedReason: aiOperations.absorbedReason,
			limitAbsorbedMicro: aiOperations.limitAbsorbedMicro,
			usedFallback: aiOperations.usedFallback,
			truncated: aiOperations.truncated,
			fxRateId: aiOperations.fxRateId
		})
		.from(aiOperations)
		.where(
			and(
				gte(aiOperations.createdAt, toEpochMs(input.fromMs)),
				lte(aiOperations.createdAt, toEpochMs(input.toMs))
			)
		)
		.orderBy(asc(aiOperations.createdAt))
		.all();
	// La clave de la operación vive en `apps`: se lee por su índice público, no por su tabla (ARCHITECTURE §3).
	const keys = operationKeysOf(
		db,
		rows.map((row) => row.appOperationId)
	);
	return rows.map((row) => ({
		date: civilDateOf(toEpochMs(row.createdAt)),
		appId: row.appId,
		operationKey: keys.get(row.appOperationId) ?? '',
		userId: row.userId,
		status: row.status,
		costMicroUsd: row.costMicroUsd,
		chargedMicro: row.chargedMicro,
		absorbedMicro: row.absorbedMicro,
		absorbedReason: row.absorbedReason,
		limitAbsorbedMicro: row.limitAbsorbedMicro,
		usedFallback: row.usedFallback,
		truncated: row.truncated,
		fxRateId: row.fxRateId
	}));
}

/** Costes de las operaciones completadas con éxito en una ventana, por operación, para el precio de referencia (BE-FR-73; L14). */
export function priceSamplesBetween(
	db: Pick<Db, 'select'>,
	input: { readonly fromMs: number; readonly toMs: number }
): { operationId: string; costMicroUsd: number }[] {
	return db
		.select({
			operationId: aiOperations.appOperationId,
			costMicroUsd: aiOperations.costMicroUsd
		})
		.from(aiOperations)
		.where(
			and(
				eq(aiOperations.status, 'ok'),
				gt(aiOperations.costMicroUsd, toMicroUsd(0)),
				gte(aiOperations.createdAt, toEpochMs(input.fromMs)),
				lte(aiOperations.createdAt, toEpochMs(input.toMs))
			)
		)
		.all()
		.map((row) => ({ operationId: row.operationId, costMicroUsd: row.costMicroUsd }));
}

export interface FirstOperationFact {
	readonly date: string;
}

/**
 * Cuentas cuya primera operación de IA (de toda su historia) cae en el periodo (W45 embudo; T318). Se mira la primera de cada
 * cuenta, no las del periodo, para que una cuenta cuente una sola vez.
 */
export function firstOperationsBetween(
	db: Pick<Db, 'select'>,
	input: { readonly fromMs: number; readonly toMs: number }
): FirstOperationFact[] {
	return db
		.select({ first: sql<number>`min(${aiOperations.createdAt})` })
		.from(aiOperations)
		.where(isNotNull(aiOperations.userId))
		.groupBy(aiOperations.userId)
		.all()
		.filter((row) => row.first >= input.fromMs && row.first <= input.toMs)
		.map((row) => ({ date: civilDateOf(toEpochMs(row.first)) }));
}
