// Servicio de `pricing` (BE-FR-19, BE-FR-72, BE-FR-87; T152). Tipo de cambio vigente, actualización desde el BCE con
// alerta por falta de actualización, valor manual auditado y el cobro en créditos. Las transacciones son `BEGIN IMMEDIATE`
// y no abren ninguna `await`: el BCE se consulta fuera de ellas.
import type { Clock } from '$lib/server/adapters/clock/clock';
import type { FxSource } from '$lib/server/adapters/ecb/fx-source';
import type { Db } from '$lib/server/db/client';
import { immediateTransaction } from '$lib/server/db/tx';
import { priceReferences } from './schema';
import { toMicro } from '$lib/shared/money';
import {
	getEffectiveConfig,
	getSetting,
	operationKeysOf,
	type AppsDeps
} from '$lib/server/features/apps';
import { recordEntry, type AuditDeps } from '$lib/server/features/audit';
import {
	alertKeys,
	clearAlert,
	raiseAlert,
	type AlertDeps
} from '$lib/server/features/notifications';
import type { Logger } from '$lib/server/logging/logger';
import type { IdGenerator } from '$lib/server/shared/ids';
import { AppError } from '$lib/server/shared/errors';
import { requireReason } from '$lib/server/shared/reason';
import { computeCharge, marginFor } from './domain/charge';
import type { ModelPrice } from './domain/estimate';
import {
	publishedSpeechTariffOf,
	publishedTariffOf,
	tariffVersionOf,
	type PublishedSpeechTariff,
	type PublishedTariff
} from './domain/tariff';
import {
	currentFx,
	currentRowOf,
	fxUsdEurPpm,
	isCurrentEcbObservation,
	isManualFxPpm,
	parseRatePpm,
	staleWeekdays,
	type CurrentFx
} from './domain/fx';
import {
	fxRowsInForce,
	insertFxRecord,
	lastEcbRecord,
	manualPriceOf,
	upsertPriceReference,
	usdEurPpmOfRate
} from './repository';

export interface PricingDeps {
	readonly db: Db;
	readonly logger: Logger;
	readonly clock: Clock;
	readonly ids: IdGenerator;
	readonly apps: AppsDeps;
	readonly audit: AuditDeps;
	readonly alerts: AlertDeps;
	readonly fxSource: FxSource;
}

export type Provider = 'openrouter' | 'mistral' | 'gemini' | 'openai';

export type RefreshOutcome =
	| { readonly status: 'updated'; readonly usdEurPpm: number }
	| { readonly status: 'no_publication' }
	| {
			readonly status: 'failed';
			readonly reason: 'unavailable' | 'invalid' | 'http' | 'stale_observation';
	  };

function numberSetting(deps: PricingDeps, key: Parameters<typeof getSetting>[1]): number {
	const value = getSetting(deps.apps, key);
	if (typeof value !== 'number')
		throw new AppError('INTERNAL_ERROR', { reason: 'settings_missing' });
	return value;
}

/** Tipo vigente en el instante de la consulta, con el id de su fila para guardarlo en la operación (`fx_rate_id`). */
export function getCurrentFxRate(
	deps: PricingDeps
): CurrentFx & { readonly fxRateId: string | null } {
	const now = deps.clock.now();
	const rows = fxRowsInForce(deps.db, now);
	const row = currentRowOf(rows, now);
	return { ...currentFx(rows, now), fxRateId: row?.id ?? null };
}

/** Alerta `fx_stale` si la última publicación del BCE está atrasada `fx_stale_alert_days` días laborables. */
async function alertIfStale(deps: PricingDeps): Promise<void> {
	const last = lastEcbRecord(deps.db);
	if (last === undefined || last.ecbDate === null) return;
	const days = staleWeekdays(last.ecbDate, String(deps.clock.today()));
	if (days >= numberSetting(deps, 'fx_stale_alert_days')) {
		await raiseAlert(deps.alerts, { key: alertKeys.fxStale(), detail: String(days) });
	}
}

/**
 * Consulta el BCE y guarda el tipo de cambio (BE-FR-87 CA1). Si no hay publicación (fin de semana), no cambia nada. Si
 * falla o la observación está atrasada, mantiene el último valor y avisa al administrador tras `fx_stale_alert_days`.
 */
export async function refreshFxFromEcb(deps: PricingDeps): Promise<RefreshOutcome> {
	const fetched = await deps.fxSource.fetchLatest();
	if (fetched.status === 'empty') return { status: 'no_publication' };

	const fail = async (
		reason: 'unavailable' | 'invalid' | 'http' | 'stale_observation'
	): Promise<RefreshOutcome> => {
		deps.logger.emit('pricing.fx.refresh_failed', { reason });
		await alertIfStale(deps);
		return { status: 'failed', reason };
	};
	if (fetched.status === 'error') return fail(fetched.reason);

	const today = String(deps.clock.today());
	if (!isCurrentEcbObservation({ timePeriod: fetched.timePeriod, today }))
		return fail('stale_observation');

	let bceRatePpm: number;
	try {
		bceRatePpm = parseRatePpm(fetched.rate);
	} catch {
		return fail('invalid');
	}
	const bufferPpm = numberSetting(deps, 'fx_buffer_pct');
	const usdEurPpm = fxUsdEurPpm({ bceRatePpm, bufferPpm });
	const now = deps.clock.now();
	immediateTransaction(deps.db, (tx) => {
		// Con un valor manual vigente, la observación se guarda sin entrar en vigor (un instante antes que el manual):
		// el manual rige hasta que se desactive (BE-FR-87 CA3) y al desactivarlo se vuelve al último valor del BCE.
		const inForce = currentRowOf(fxRowsInForce(tx, now), now);
		const effectiveFrom = inForce?.source === 'manual' ? inForce.effectiveFrom - 1 : now;
		insertFxRecord(tx, {
			id: deps.ids('fx'),
			usdEurPpm,
			source: 'ecb',
			ecbRatePpm: bceRatePpm,
			ecbDate: fetched.timePeriod,
			bufferPpm,
			effectiveFrom,
			createdBy: null,
			createdAt: now
		});
	});
	deps.logger.emit('pricing.fx.refreshed', {});
	clearAlert(deps.alerts, alertKeys.fxStale());
	return { status: 'updated', usdEurPpm };
}

/** Lanza `VALIDATION_ERROR` en el campo si el tipo manual no es un entero entre 500.000 y 2.000.000 ppm (C-48). */
function requireManualFxPpm(usdEurPpm: number): void {
	if (!isManualFxPpm(usdEurPpm)) throw new AppError('VALIDATION_ERROR', { field: 'usdEurPpm' });
}

/**
 * Vista previa del tipo manual (C-48; W38): el tipo vigente y el nuevo, sin escribir nada. Valida el valor igual que
 * `setManualFx`.
 */
export function previewManualFx(
	deps: PricingDeps,
	usdEurPpm: number
): { readonly beforePpm: number; readonly afterPpm: number } {
	requireManualFxPpm(usdEurPpm);
	return { beforePpm: getCurrentFxRate(deps).usdEurPpm, afterPpm: usdEurPpm };
}

/**
 * Fija un tipo manual que sustituye al automático hasta que se desactive (BE-FR-87 CA3), con su auditoría. Solo admite un
 * entero entre 500.000 y 2.000.000 ppm (0,50 a 2,00 EUR por USD; C-48). Devuelve el id de la entrada de auditoría (UX-13).
 */
export function setManualFx(
	deps: PricingDeps,
	input: { readonly adminId: string; readonly usdEurPpm: number; readonly reason: string }
): string {
	const reason = requireReason(input.reason);
	requireManualFxPpm(input.usdEurPpm);
	const now = deps.clock.now();
	const entryId = immediateTransaction(deps.db, (tx) => {
		const before = getCurrentFxRate(deps).usdEurPpm;
		const id = deps.ids('fx');
		insertFxRecord(tx, {
			id,
			usdEurPpm: input.usdEurPpm,
			source: 'manual',
			ecbRatePpm: null,
			ecbDate: null,
			bufferPpm: null,
			effectiveFrom: now,
			createdBy: input.adminId,
			createdAt: now
		});
		return recordEntry(
			tx,
			{
				adminId: input.adminId,
				action: 'pricing.fx.manual_set',
				entity: 'fx_rate',
				entityId: id,
				before: { usdEurPpm: before },
				after: { usdEurPpm: input.usdEurPpm },
				reason
			},
			deps.audit
		);
	});
	deps.logger.emit('pricing.fx.manual_set', {});
	return entryId;
}

/**
 * Desactiva el manual: inserta una fila `ecb` con el último valor del BCE (BE-FR-87 CA3). Sin ningún valor del BCE no hay
 * a qué volver, y no se hace nada. Si se aplica, devuelve el id de la entrada de auditoría (UX-13).
 */
export function clearManualFx(
	deps: PricingDeps,
	input: { readonly adminId: string; readonly reason: string }
): { readonly ok: true; readonly entryId: string } | { readonly ok: false } {
	const reason = requireReason(input.reason);
	const now = deps.clock.now();
	const outcome = immediateTransaction(
		deps.db,
		(tx): { readonly ok: true; readonly entryId: string } | { readonly ok: false } => {
			const last = lastEcbRecord(tx);
			if (
				last === undefined ||
				last.ecbRatePpm === null ||
				last.ecbDate === null ||
				last.bufferPpm === null
			)
				return { ok: false };
			const before = getCurrentFxRate(deps).usdEurPpm;
			insertFxRecord(tx, {
				id: deps.ids('fx'),
				usdEurPpm: last.usdEurPpm,
				source: 'ecb',
				ecbRatePpm: last.ecbRatePpm,
				ecbDate: last.ecbDate,
				bufferPpm: last.bufferPpm,
				effectiveFrom: now,
				createdBy: null,
				createdAt: now
			});
			const entryId = recordEntry(
				tx,
				{
					adminId: input.adminId,
					action: 'pricing.fx.manual_cleared',
					entity: 'fx_rate',
					entityId: null,
					before: { usdEurPpm: before },
					after: { usdEurPpm: last.usdEurPpm },
					reason
				},
				deps.audit
			);
			return { ok: true, entryId };
		}
	);
	if (outcome.ok) deps.logger.emit('pricing.fx.manual_cleared', {});
	return outcome;
}

/** Ajuste de la comisión indirecta de cada proveedor (`provider_fee_pct_*`). */
const PROVIDER_FEE_KEYS = Object.freeze({
	openrouter: 'provider_fee_pct_openrouter',
	mistral: 'provider_fee_pct_mistral',
	gemini: 'provider_fee_pct_gemini',
	openai: 'provider_fee_pct_openai'
} as const);

/** Tarifa de la voz de cada proveedor por 1.000 caracteres, en micro-USD (`tts_*_price_per_1k_chars_usd`). */
const SPEECH_PRICE_KEYS = Object.freeze({
	gemini: 'tts_gemini_price_per_1k_chars_usd',
	openai: 'tts_openai_price_per_1k_chars_usd'
} as const);

/**
 * Cobro en créditos de un coste en micro-USD (BE-FR-19): comisión del proveedor, tipo vigente, margen de la operación
 * (o el global) y créditos por euro de consumo. Sirve al cobro real y a la estimación del coste máximo.
 */
export function chargeFor(
	deps: PricingDeps,
	input: {
		readonly appId: string;
		readonly operationKey: string;
		readonly costMicroUsd: number;
		readonly provider: Provider;
	}
): { readonly chargeMicro: number; readonly fxRateId: string | null } {
	const effective = getEffectiveConfig(deps.apps, {
		appId: input.appId,
		operationKey: input.operationKey
	});
	const feeKey = PROVIDER_FEE_KEYS[input.provider];
	const fx = getCurrentFxRate(deps);
	const chargeMicro = computeCharge({
		costMicroUsd: input.costMicroUsd,
		providerFeePpm: numberSetting(deps, feeKey),
		fxUsdEurPpm: fx.usdEurPpm,
		marginPpm: marginFor({
			operationMarginPpm: effective.operation?.marginPpm ?? null,
			globalMarginPpm: numberSetting(deps, 'margin_global')
		}),
		creditsPerEurUsage: numberSetting(deps, 'credits_per_eur_usage')
	});
	return { chargeMicro, fxRateId: fx.fxRateId };
}

export interface PublishedPricing {
	/** Cambia solo cuando cambia algún precio publicado. */
	readonly version: string;
	readonly operations: Readonly<
		Record<
			string,
			| (PublishedTariff & { readonly kind: 'chat' })
			| (PublishedSpeechTariff & { readonly kind: 'speech' })
		>
	>;
}

/**
 * Tarifa que se publica en el estado de la app (spec 002, LV-FR-12): por operación de chat, el precio por millón de tokens
 * de entrada y de salida con la misma fórmula del cobro (comisión, tipo vigente, margen de la operación y créditos por euro).
 * Una operación sin ningún precio de modelo conocido no aparece: no se inventa un precio.
 */
export function publishedPricingOf(
	deps: PricingDeps,
	operations: readonly {
		readonly key: string;
		readonly marginPpm: number;
		readonly prices: readonly ModelPrice[];
	}[],
	/** Operaciones de voz (spec 002, LV-FR-17): su proveedor y su tarifa por 1.000 caracteres, en micro-USD. */
	speech: readonly {
		readonly key: string;
		readonly marginPpm: number;
		readonly provider: 'gemini' | 'openai';
	}[] = []
): PublishedPricing {
	const providerFeePpm = numberSetting(deps, 'provider_fee_pct_openrouter');
	const creditsPerEurUsage = numberSetting(deps, 'credits_per_eur_usage');
	const fxUsdEurPpm = getCurrentFxRate(deps).usdEurPpm;
	const entries: [string, PublishedTariff][] = [];
	for (const operation of operations) {
		const tariff = publishedTariffOf(operation.prices, {
			providerFeePpm,
			fxUsdEurPpm,
			marginPpm: operation.marginPpm,
			creditsPerEurUsage
		});
		if (tariff !== null) entries.push([operation.key, tariff]);
	}
	const speechEntries: [string, PublishedSpeechTariff][] = speech.map((operation) => [
		operation.key,
		publishedSpeechTariffOf(numberSetting(deps, SPEECH_PRICE_KEYS[operation.provider]), {
			providerFeePpm: numberSetting(deps, PROVIDER_FEE_KEYS[operation.provider]),
			fxUsdEurPpm,
			marginPpm: operation.marginPpm,
			creditsPerEurUsage
		})
	]);
	const tariffs: Record<string, PublishedTariff | PublishedSpeechTariff> = {};
	const published: Record<string, PublishedPricing['operations'][string]> = {};
	for (const [key, tariff] of entries) {
		tariffs[key] = tariff;
		published[key] = { kind: 'chat', ...tariff };
	}
	for (const [key, tariff] of speechEntries) {
		tariffs[key] = tariff;
		published[key] = { kind: 'speech', ...tariff };
	}
	return { version: tariffVersionOf(tariffs), operations: published };
}

/** Tipo USD→EUR (ppm) con el que se hizo una operación, por su `fx_rate_id` (T316). Nulo si no existe. */
export function usdEurPpmOf(deps: PricingDeps, fxRateId: string): number | null {
	return usdEurPpmOfRate(deps.db, fxRateId);
}

/** Guarda el precio de referencia calculado por la tarea diaria, en una transacción (BE-FR-73). El valor manual no se toca. */
export function savePriceReference(
	deps: { readonly db: Db },
	input: {
		readonly operationId: string;
		readonly typicalMicro: number | null;
		readonly source: 'auto' | 'manual' | null;
		readonly sampleSize: number;
		readonly computedAt: number;
	}
): void {
	immediateTransaction(deps.db, (tx) => {
		upsertPriceReference(tx, input);
	});
}

/** Valor manual del coste típico de una operación, para el cálculo diario (BE-FR-73). */
export function manualPriceFor(deps: { readonly db: Db }, operationId: string): number | null {
	return manualPriceOf(deps.db, operationId);
}

/**
 * Fija o quita el valor manual del coste típico de una operación (BE-FR-73; W38). El valor manual no toca el calculado ni su origen:
 * sobrevive a los recálculos diarios. Queda en la auditoría con el valor anterior y el nuevo; devuelve el id de la entrada (UX-13).
 * Una operación que no existe es `NOT_FOUND` en `operation`, sin escribir ni auditar (C-58).
 */
export function setManualPrice(
	deps: Pick<PricingDeps, 'db' | 'logger' | 'clock' | 'audit'>,
	input: {
		readonly adminId: string;
		readonly operationId: string;
		readonly microUsd: number | null;
		readonly reason: string;
	}
): string {
	const reason = requireReason(input.reason);
	if (input.microUsd !== null && (!Number.isInteger(input.microUsd) || input.microUsd < 0)) {
		throw new AppError('VALIDATION_ERROR', { field: 'microUsd' });
	}
	return immediateTransaction(deps.db, (tx) => {
		if (!operationKeysOf(tx, [input.operationId]).has(input.operationId)) {
			throw new AppError('NOT_FOUND', { field: 'operation' });
		}
		const before = manualPriceOf(tx, input.operationId);
		const manual = input.microUsd === null ? null : toMicro(input.microUsd);
		tx.insert(priceReferences)
			.values({
				operationId: input.operationId,
				manualTypicalMicro: manual,
				sampleSize: 0,
				computedAt: null
			})
			.onConflictDoUpdate({
				target: priceReferences.operationId,
				set: { manualTypicalMicro: manual }
			})
			.run();
		const entryId = recordEntry(
			tx,
			{
				adminId: input.adminId,
				action: 'pricing.price.manual',
				entity: 'price_reference',
				entityId: input.operationId,
				before: { manualMicro: before },
				after: { manualMicro: input.microUsd },
				reason
			},
			deps.audit
		);
		deps.logger.emit('pricing.price.manual_set', { cleared: input.microUsd === null });
		return entryId;
	});
}
