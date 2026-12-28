// Servicio de `ai` (BE-FR-17, BE-FR-21, BE-FR-30–34, BE-FR-37, BE-FR-71, BE-FR-72, BE-FR-79–82; FR-027–FR-033, FR-059,
// FR-061, FR-063; T166–T171). El flujo de §8: comprobaciones, idempotencia, validación, coste máximo, reserva en la
// transacción 1, llamada al proveedor fuera de cualquier transacción, y cobro y liberación en la transacción 2.
import type { Clock } from '$lib/server/adapters/clock/clock';
import type { AiGateway, ChatOutcome, ChatRequest } from '$lib/server/adapters/openrouter/gateway';
import type { Db } from '$lib/server/db/client';
import { immediateTransaction, type Tx } from '$lib/server/db/tx';
import {
	chatOperationOf,
	getEffectiveConfig,
	getSetting,
	type AppsDeps,
	type ChatOperation,
	type EffectiveOperation
} from '$lib/server/features/apps';
import { pendingAcceptancesOf } from '$lib/server/features/legal';
import type { Credits } from '$lib/server/features/credits';
import {
	chargeFor,
	checkMaxCost,
	estimateChatMicroUsd,
	getCurrentFxRate,
	usdEurPpmOf,
	type PricingDeps
} from '$lib/server/features/pricing';
import {
	alertKeys,
	clearAlert,
	raiseAlert,
	sendAccountEmail,
	type AlertDeps,
	type NotificationsDeps
} from '$lib/server/features/notifications';
import { recipientOf } from '$lib/server/features/accounts';
import {
	eurCentsOf,
	guardAccessAndBrake,
	guardFrequency,
	type ProtectionsDeps,
	type ProtectionsRuntime
} from '$lib/server/features/protections';
import { assignedModelsOf, CHAT_RETRY_WAITS_MS } from '$lib/server/features/apps';
import { detectAssignedModelIssues } from './domain/model-watch';
import type { ModelCatalogEntry } from '$lib/server/adapters/openrouter/gateway';
import type { ModelPricingJson } from './schema';
import { readModelCache } from './repository';
import type { Logger } from '$lib/server/logging/logger';
import { AppError, type ErrorCode } from '$lib/server/shared/errors';
import type { IdGenerator } from '$lib/server/shared/ids';
import { civilDateOf, startOfMadridDay } from '$lib/shared/dates';
import { toMicro, toMicroUsd } from '$lib/shared/money';
import { toEpochMs, type EpochMs } from '$lib/shared/time';
import type { ChatRequestBody, ChatResponseBody } from './contract';
import { decideIdempotency, type IdempotencyDecision } from './domain/idempotency';
import { planAttempts, type PlannedAttempt } from './domain/fallback';
import { applyRequestLimit, exceedsRequestLimit } from './domain/request-limit';
import { contentRejectionOf } from './domain/content-rejection';
import { effectiveOutputCap } from './domain/output-cap';
import { reserveRejection } from './balance-details';
import {
	charCountOf,
	checkChatInput,
	checkMessageSizes,
	imageCountOf,
	type ChatOperationView
} from './domain/chat-input';
import type { OperationStatus } from './domain/operation-state';
import {
	checkVariables,
	renderTemplate,
	type ChatMessage,
	type TemplateVariableDef
} from './domain/template-variables';
import type { AiLogFields } from './events';
import {
	countFlaggedSince,
	insertOperation,
	interruptInProgress,
	operationsByKey,
	pricesOf,
	replaceModelCache,
	updateOperation,
	type OperationInsert,
	type OperationPatch,
	realCostByUserOfDay
} from './repository';

/**
 * Reintentos del principal y esperas entre ellos (BE-FR-77 CA4). El tiempo máximo de cada intento es el `timeout_ms` de
 * la operación (45 s por defecto); el total de la operación es la suma de sus intentos y esperas, que `/app/status`
 * informa. No es un tope: si el principal falla, el respaldo corre con su propio tiempo.
 */
export interface RetryPolicy {
	readonly retries: number;
	readonly waitsMs: readonly number[];
}

export const DEFAULT_RETRY_POLICY: RetryPolicy = Object.freeze({
	retries: 1,
	waitsMs: CHAT_RETRY_WAITS_MS
});

/** Tope de salida cuando la operación no fija `max_output_tokens`. Solo sirve para estimar el coste máximo. */
const DEFAULT_MAX_OUTPUT_TOKENS = 4_096;

export interface AiDeps {
	readonly db: Db;
	/** Avisos por email (saldo bajo, BE-FR-49.7). Opcional solo en los montajes de prueba; la composición siempre lo da. */
	readonly notifications?: NotificationsDeps;
	readonly logger: Logger;
	readonly clock: Clock;
	readonly ids: IdGenerator;
	readonly apps: AppsDeps;
	readonly credits: Credits;
	readonly pricing: PricingDeps;
	readonly gateway: AiGateway;
	readonly alerts: AlertDeps;
	readonly retry?: RetryPolicy;
	/** Estado en memoria de frecuencia y concurrencia (T200), uno por proceso. */
	readonly protections: ProtectionsRuntime;
}

/** Dependencias de `protections` a partir de las de `ai`: el coste diario sale de la tabla de operaciones de `ai`. */
export function protectionsOf(deps: AiDeps): ProtectionsDeps {
	return {
		db: deps.db,
		clock: deps.clock,
		logger: deps.logger,
		apps: deps.apps,
		credits: deps.credits,
		alerts: deps.alerts,
		dailyCosts: {
			costByUserOfDay: (from, until) => realCostCentsByUserOfDay(deps, from, until)
		},
		runtime: deps.protections
	};
}

/**
 * Coste real del día por cuenta en céntimos de euro, para el freno global (BE-FR-46; C-49). Cada grupo se convierte con
 * el tipo vigente cuando se cobró su operación (`fx_rate_id`, BE-FR-87 CA1). Una operación sin tipo guardado (no había
 * filas en `fx_rates`, o no tuvo coste que cobrar) usa el tipo vigente ahora: el freno protege y no debe quedarse corto.
 * El redondeo es hacia arriba, como en `protections`.
 */
function realCostCentsByUserOfDay(
	deps: AiDeps,
	from: EpochMs,
	until: EpochMs
): { readonly userId: string; readonly costEurCents: number }[] {
	let currentPpm: number | undefined;
	const ppmOf = (fxRateId: string | null): number => {
		const stored = fxRateId === null ? null : usdEurPpmOf(deps.pricing, fxRateId);
		if (stored !== null) return stored;
		currentPpm ??= getCurrentFxRate(deps.pricing).usdEurPpm;
		return currentPpm;
	};
	const cents = new Map<string, number>();
	for (const row of realCostByUserOfDay(deps.db, from, until)) {
		const rowCents = eurCentsOf({
			costMicroUsd: row.costMicroUsd,
			fxUsdEurPpm: ppmOf(row.fxRateId)
		});
		cents.set(row.userId, (cents.get(row.userId) ?? 0) + rowCents);
	}
	return [...cents].map(([userId, costEurCents]) => ({ userId, costEurCents }));
}

/** Contexto de la petición: quién llama, desde qué app, la señal de desconexión y la clave de idempotencia. */
export interface ChatContext {
	readonly userId: string;
	readonly appId: string;
	readonly appTitle: string;
	readonly sessionId: string | null;
	readonly appVersion: string | null;
	readonly idempotencyKey: string | null;
	readonly signal: AbortSignal;
}

type RejectReason = AiLogFields['ai.operation.rejected']['reason'];

export function numberSetting(deps: AiDeps, key: Parameters<typeof getSetting>[1]): number {
	const value = getSetting(deps.apps, key);
	if (typeof value !== 'number')
		throw new AppError('INTERNAL_ERROR', { reason: 'settings_missing' });
	return value;
}

/** Rechazo antes de llamar al proveedor (`ai.operation.rejected`, sin cobro). Nunca devuelve. */
export function reject(
	deps: AiDeps,
	operation: string,
	reason: RejectReason,
	code: ErrorCode,
	details: Readonly<Record<string, unknown>> = {}
): never {
	deps.logger.emit('ai.operation.rejected', { operation, reason });
	throw new AppError(code, details);
}

export function toDefs(template: NonNullable<ChatOperation['template']>): TemplateVariableDef[] {
	return template.variables.map((variable) => ({
		name: variable.name,
		type: variable.type,
		required: variable.required,
		...(variable.max_chars !== undefined ? { maxChars: variable.max_chars } : {}),
		...(variable.max_mb !== undefined ? { maxMb: variable.max_mb } : {})
	}));
}

function viewOf(
	op: ChatOperation,
	limits: EffectiveOperation['limits'],
	appId: string
): ChatOperationView {
	return {
		appId,
		active: op.active,
		kind: op.kind,
		mode: op.mode,
		capabilities: op.capabilities,
		limits: { maxTextChars: limits.max_text_chars, maxImageMb: limits.max_image_mb }
	};
}

/** Coste en micro-USD de los tokens reales con el precio del modelo que respondió, redondeado hacia arriba. */
function tokenCostMicroUsd(
	tokens: { readonly input: number; readonly output: number },
	price: { readonly inputPerMTokMicroUsd: number; readonly outputPerMTokMicroUsd: number }
): number {
	return Math.ceil(
		(tokens.input * price.inputPerMTokMicroUsd + tokens.output * price.outputPerMTokMicroUsd) /
			1_000_000
	);
}

/** Espera de reintento que se interrumpe si el cliente se va. */
export function waitAbortable(ms: number, signal: AbortSignal): Promise<void> {
	return new Promise((resolve) => {
		if (signal.aborted) {
			resolve();
			return;
		}
		const timer = setTimeout(resolve, ms);
		signal.addEventListener(
			'abort',
			() => {
				clearTimeout(timer);
				resolve();
			},
			{ once: true }
		);
	});
}

export type ProviderOk = Extract<ChatOutcome, { status: 'ok' }>;
export type ProviderResult =
	| { readonly kind: 'ok'; readonly outcome: ProviderOk; readonly attempt: PlannedAttempt }
	| { readonly kind: 'flagged' }
	| { readonly kind: 'cancelled' }
	| { readonly kind: 'failed'; readonly code: 'PROVIDER_ERROR' | 'PROVIDER_TIMEOUT' };

/** Intentos del principal y después cada respaldo, en orden y dentro del tiempo total de la operación (BE-FR-77 CA4). */
export async function callProvider(
	deps: AiDeps,
	ctx: ChatContext,
	operationId: string,
	op: EffectiveOperation,
	request: Omit<ChatRequest, 'model' | 'timeoutMs' | 'signal'>
): Promise<ProviderResult> {
	const policy = deps.retry ?? DEFAULT_RETRY_POLICY;
	if (op.model === null) throw new AppError('INTERNAL_ERROR', { reason: 'model_missing' });
	const attempts = planAttempts({
		primary: op.model,
		fallbacks: op.fallbackModels,
		retries: policy.retries,
		waitsMs: policy.waitsMs,
		attemptTimeoutMs: op.timeoutMs,
		fallbackTimeoutMs: op.timeoutMs
	});
	let lastCode: 'PROVIDER_ERROR' | 'PROVIDER_TIMEOUT' = 'PROVIDER_ERROR';
	for (const [index, attempt] of attempts.entries()) {
		if (index > 0) await waitAbortable(attempt.waitBeforeMs, ctx.signal);
		if (ctx.signal.aborted) return { kind: 'cancelled' };
		if (attempt.isFallback && !attempts[index - 1]?.isFallback) {
			deps.logger.emit('ai.provider.fallback', {
				operationId,
				provider: 'openrouter',
				model: attempt.model,
				attempt: index + 1
			});
		}
		const result = await deps.gateway.chat({
			...request,
			model: attempt.model,
			timeoutMs: attempt.timeoutMs,
			signal: ctx.signal
		});
		if (result.status === 'ok') return { kind: 'ok', outcome: result, attempt };
		if (result.status === 'flagged') return { kind: 'flagged' };
		if (result.reason === 'aborted') return { kind: 'cancelled' };
		lastCode = result.reason === 'timeout' ? 'PROVIDER_TIMEOUT' : 'PROVIDER_ERROR';
		if (index < attempts.length - 1) {
			deps.logger.emit('ai.provider.retry', {
				operationId,
				provider: 'openrouter',
				attempt: index + 1,
				httpStatus: result.httpStatus,
				errorCode: result.reason
			});
		}
	}
	return { kind: 'failed', code: lastCode };
}

/** Fila de una operación que no llega a llamar al proveedor (rechazo) o que empieza (`in_progress`). */
export function rowOf(
	ctx: ChatContext,
	op: ChatOperation,
	id: string,
	key: string | null,
	now: EpochMs,
	status: OperationStatus,
	errorCode: string | null
): OperationInsert {
	return {
		id,
		userId: ctx.userId,
		appId: ctx.appId,
		sessionId: ctx.sessionId,
		appOperationId: op.id,
		promptTemplateId: op.template?.id ?? null,
		status,
		idempotencyKey: key,
		provider: null,
		model: null,
		usedFallback: false,
		costMicroUsd: toMicroUsd(0),
		costEstimated: false,
		holdMicro: null,
		chargedMicro: toMicro(0),
		absorbedMicro: toMicro(0),
		absorbedReason: null,
		limitAbsorbedMicro: toMicro(0),
		truncated: false,
		flagged: false,
		appVersion: ctx.appVersion,
		errorCode,
		createdAt: now,
		completedAt: status === 'in_progress' ? null : now
	};
}

/**
 * Rechazo por el máximo de la petición (BE-FR-106), después del tope de la operación y antes de reservar: deja la fila
 * `rejected` como los demás rechazos por coste. Una repetición gratuita no se rechaza, porque no cobra nada.
 */
export function guardRequestLimit(
	deps: AiDeps,
	ctx: ChatContext,
	op: ChatOperation,
	input: {
		readonly operation: string;
		readonly estimateMicro: number;
		readonly maxChargeMicro: number | undefined;
		readonly replay: boolean;
		readonly now: EpochMs;
	}
): void {
	const { estimateMicro, maxChargeMicro } = input;
	if (input.replay || !exceedsRequestLimit(estimateMicro, maxChargeMicro)) return;
	immediateTransaction(deps.db, (tx) => {
		insertOperation(
			tx,
			rowOf(
				ctx,
				op,
				deps.ids('op'),
				ctx.idempotencyKey,
				input.now,
				'rejected',
				'CHARGE_LIMIT_EXCEEDED'
			)
		);
	});
	reject(deps, input.operation, 'charge_limit_exceeded', 'CHARGE_LIMIT_EXCEEDED', {
		estimatedMicro: estimateMicro,
		maxChargeMicro
	});
}

/**
 * Pasos 9 y 10 de §8: documentos legales pendientes (TERMS_ACCEPTANCE_REQUIRED) e idempotencia (BE-FR-81). Lanza si la
 * petición no puede seguir; si sigue, devuelve si es la repetición de una operación no entregada (sin cobro) y, en ese caso,
 * cuánto se cobró por ella.
 */
export function admissionOf(
	deps: AiDeps,
	ctx: ChatContext,
	operation: string,
	now: EpochMs
): { readonly replay: boolean; readonly originalChargedMicro: number | null } {
	const key = ctx.idempotencyKey;

	// Documentos legales pendientes (TERMS_ACCEPTANCE_REQUIRED).
	const pending = pendingAcceptancesOf(deps.db, ctx.userId, now);
	if (pending.length > 0) {
		deps.logger.emit('legal.acceptance.required', { count: pending.length });
		throw new AppError('TERMS_ACCEPTANCE_REQUIRED', {
			pending: pending.map((item) => ({ document: item.document, version: item.version }))
		});
	}

	// Idempotencia
	const windowMs = numberSetting(deps, 'idempotency_window_minutes') * 60_000;
	const rows = key === null ? [] : operationsByKey(deps.db, { userId: ctx.userId, key });
	const decision: IdempotencyDecision = decideIdempotency({
		key,
		history: rows.map((row) => ({
			status: row.status,
			createdAt: row.createdAt,
			operationId: row.id,
			paid: row.holdMicro !== null,
			chargedMicro: row.chargedMicro
		})),
		now,
		windowMs
	});
	if (decision.action === 'in_progress') {
		reject(deps, operation, 'request_in_progress', 'REQUEST_IN_PROGRESS');
	}
	if (decision.action === 'duplicate') {
		reject(deps, operation, 'duplicate_request', 'DUPLICATE_REQUEST', {
			operationId: decision.operationId,
			chargedMicro: decision.chargedMicro
		});
	}
	if (!decision.replayOfUndelivered) return { replay: false, originalChargedMicro: null };
	const last = rows[0];
	if (last !== undefined) {
		deps.logger.emit('ai.idempotency.replayed', {
			operationId: last.id,
			reason: 'undelivered_retry'
		});
	}
	return { replay: true, originalChargedMicro: decision.originalChargedMicro };
}

/**
 * Chat (E07). Devuelve la respuesta, o `null` si el cliente se fue antes de recibirla: la operación queda `cancelled`
 * (sin cobro) o `undelivered` (cobrada, porque el proveedor ya había respondido).
 */
export async function runChat(
	deps: AiDeps,
	ctx: ChatContext,
	body: ChatRequestBody
): Promise<ChatResponseBody | null> {
	// Pasos 6 a 8 de §8: versión, mantenimiento y freno global (FR-069, FR-072, FR-073, FR-074).
	const protections = protectionsOf(deps);
	guardAccessAndBrake(protections, {
		endpoint: 'ai',
		appId: ctx.appId,
		appVersion: ctx.appVersion,
		userId: ctx.userId
	});
	const now = toEpochMs(deps.clock.now());
	const key = ctx.idempotencyKey;

	// Pasos 9 y 10: documentos legales e idempotencia (compartido con la transcripción y la imagen).
	const { replay, originalChargedMicro } = admissionOf(deps, ctx, body.operation, now);

	// Paso 11: la operación existe, está activa y es de chat. Sin fila si no es válida.
	const op = chatOperationOf(deps.apps, ctx.appId, body.operation);
	if (op === undefined || !op.active || op.kind !== 'chat') {
		reject(deps, body.operation, 'unknown_operation', 'VALIDATION_ERROR', { field: 'operation' });
	}
	const effective = getEffectiveConfig(deps.apps, {
		appId: ctx.appId,
		operationKey: body.operation
	});
	const eop = effective.operation;
	if (eop === null) throw new AppError('INTERNAL_ERROR', { reason: 'operation_missing' });
	const view = viewOf(op, eop.limits, ctx.appId);

	const check = checkChatInput({
		operation: view,
		appId: ctx.appId,
		body: {
			messages: body.messages,
			variables: body.variables,
			response_format: body.response_format,
			tools: body.tools,
			tool_choice: body.tool_choice
		}
	});
	if (!check.ok) {
		reject(
			deps,
			body.operation,
			check.code === 'PAYLOAD_TOO_LARGE' ? 'payload_too_large' : 'validation',
			check.code,
			{
				field: check.field,
				...(check.maxChars !== undefined ? { maxChars: check.maxChars } : {}),
				...(check.maxMb !== undefined ? { maxMb: check.maxMb } : {})
			}
		);
	}

	// Tope de salida de la petición (LV-FR-05): nunca por encima del de la operación.
	const outputCap = effectiveOutputCap({
		requested: body.maxOutputTokens,
		operationCap: eop.maxOutputTokens,
		defaultCap: DEFAULT_MAX_OUTPUT_TOKENS
	});
	if (!outputCap.ok) {
		reject(deps, body.operation, 'validation', 'VALIDATION_ERROR', { field: outputCap.field });
	}

	let messages: readonly ChatMessage[];
	let responseFormat: unknown;
	let tools: unknown;
	let toolChoice: unknown;
	if (op.mode === 'plantilla') {
		const template = op.template;
		if (template === null) throw new AppError('INTERNAL_ERROR', { reason: 'template_missing' });
		const defs = toDefs(template);
		const values = body.variables ?? {};
		const variables = checkVariables(defs, values);
		if (!variables.ok) {
			reject(deps, body.operation, 'validation', 'VALIDATION_ERROR', { field: variables.field });
		}
		messages = renderTemplate(template.messages, values, defs);
		const rendered = checkMessageSizes(messages, view.limits);
		if (!rendered.ok) {
			reject(deps, body.operation, 'payload_too_large', 'PAYLOAD_TOO_LARGE', {
				field: 'messages',
				...(rendered.maxChars !== undefined ? { maxChars: rendered.maxChars } : {}),
				...(rendered.maxMb !== undefined ? { maxMb: rendered.maxMb } : {})
			});
		}
		responseFormat = template.responseFormat ?? undefined;
		tools = template.tools?.tools;
	} else {
		messages = body.messages ?? [];
		responseFormat = body.response_format;
		tools = body.tools;
		toolChoice = body.tool_choice;
	}

	// Paso 12: frecuencia por minuto (BE-FR-43), después de la idempotencia y la validación para que un reintento con la
	// clave ya usada o una petición inválida no gasten cupo (C-39).
	guardFrequency(protections, { appId: ctx.appId, userId: ctx.userId, transcription: false });

	// Coste máximo (paso 13, BE-FR-72): precio más caro entre el principal y los respaldos, en micro-USD y luego en µc.
	const modelIds = [eop.model, ...eop.fallbackModels].filter((id): id is string => id !== null);
	const prices = [...pricesOf(deps.db, modelIds).values()];
	const estimatedUsd =
		prices.length > 0
			? estimateChatMicroUsd({
					charCount: charCountOf(messages),
					imageCount: imageCountOf(messages),
					charsPerToken: numberSetting(deps, 'chars_per_token_estimate'),
					imageTokens: numberSetting(deps, 'image_input_token_estimate'),
					maxOutputTokens: outputCap.reserveTokens,
					models: prices
				})
			: op.estimatedMaxCostMicroUsd;
	const estimateMicro =
		estimatedUsd === null
			? eop.maxCostMicro
			: chargeFor(deps.pricing, {
					appId: ctx.appId,
					operationKey: body.operation,
					costMicroUsd: estimatedUsd,
					provider: 'openrouter'
				}).chargeMicro;
	if (!checkMaxCost({ estimatedMicro: estimateMicro, maxMicro: eop.maxCostMicro }).ok) {
		immediateTransaction(deps.db, (tx) => {
			insertOperation(
				tx,
				rowOf(ctx, op, deps.ids('op'), key, now, 'rejected', 'OPERATION_TOO_EXPENSIVE')
			);
		});
		reject(deps, body.operation, 'operation_too_expensive', 'OPERATION_TOO_EXPENSIVE', {
			estimatedMicro: estimateMicro,
			maxMicro: eop.maxCostMicro
		});
	}
	guardRequestLimit(deps, ctx, op, {
		operation: body.operation,
		estimateMicro,
		maxChargeMicro: body.maxChargeMicro,
		replay,
		now
	});

	// Transacción 1: fila `in_progress` y reserva del coste máximo (BE-FR-71). Una repetición tras `undelivered` no
	// reserva: su coste queda absorbido (BE-FR-81 CA1). Sin saldo, la fila queda `rejected` y no hay reserva.
	const operationId = deps.ids('op');
	const holdAmount = Math.max(1, estimateMicro);
	const reserved = immediateTransaction(deps.db, (tx) => {
		insertOperation(tx, rowOf(ctx, op, operationId, key, now, 'in_progress', null));
		if (replay) return { ok: true as const, holdId: null };
		const outcome = deps.credits.reserve({
			userId: ctx.userId,
			appId: ctx.appId,
			operationId,
			amountMicro: holdAmount
		});
		if (!outcome.ok) {
			updateOperation(tx, operationId, {
				status: 'rejected',
				errorCode: 'INSUFFICIENT_BALANCE',
				completedAt: now
			});
			return { ok: false as const, outcome };
		}
		updateOperation(tx, operationId, { holdMicro: toMicro(holdAmount) });
		return { ok: true as const, holdId: outcome.holdId };
	});
	if (!reserved.ok) {
		// El rechazo por saldo lo registra `credits` (`credits.hold.rejected`); el contrato no lo lista como rechazo de ai.
		const failure = reserved.outcome;
		const rejection = reserveRejection(failure);
		throw new AppError(rejection.code, rejection.details);
	}
	deps.logger.emit('ai.operation.started', { operationId, operation: body.operation });

	// Proveedor, fuera de cualquier transacción. Un fallo inesperado libera la reserva antes de propagarse; los fallos
	// esperados (cancelación, moderación, todos los intentos) los cierra su propio `settle…`.
	let result: ProviderResult;
	try {
		result = await callProvider(deps, ctx, operationId, eop, {
			messages,
			maxTokens: outputCap.providerMaxTokens ?? null,
			temperature: op.temperatureMilli / 1000,
			reasoningEffort: op.reasoningEffort ?? undefined,
			responseFormat,
			tools,
			toolChoice,
			...(op.preferredProvider !== null ? { order: [op.preferredProvider] } : {}),
			requireParameters: responseFormat !== undefined || tools !== undefined,
			appTitle: ctx.appTitle
		});
	} catch (error) {
		abandonUnexpected(deps, operationId, reserved.holdId, now);
		throw error;
	}
	if (result.kind === 'cancelled') {
		settleAbandoned(deps, operationId, body.operation, reserved.holdId, now, 'cancelled');
		return null;
	}
	if (result.kind === 'flagged') {
		await settleFlagged(deps, ctx, operationId, body.operation, reserved.holdId, now);
	}
	if (result.kind === 'failed') {
		settleFailed(deps, operationId, body.operation, reserved.holdId, now, result.code);
	}
	if (result.kind !== 'ok') return null;
	return await settleOk(deps, ctx, {
		operationId,
		operation: body.operation,
		holdId: reserved.holdId,
		replay,
		originalChargedMicro,
		maxChargeMicro: body.maxChargeMicro,
		now,
		result,
		holdMicro: holdAmount,
		responseFormat: responseFormat !== undefined
	});
}

/** Fallo inesperado tras reservar: libera la reserva y deja la fila como error interno, sin cobro. */
export function abandonUnexpected(
	deps: AiDeps,
	operationId: string,
	holdId: string | null,
	now: EpochMs
): void {
	immediateTransaction(deps.db, (tx) => {
		updateOperation(tx, operationId, {
			status: 'provider_error',
			errorCode: 'INTERNAL_ERROR',
			completedAt: now
		});
	});
	if (holdId !== null) deps.credits.release({ holdId, reason: 'released' });
}

/** Cancelada antes de la respuesta del proveedor: sin cobro, reserva liberada, y el evento (BE-FR-37 CA1, D-05). */
export function settleAbandoned(
	deps: AiDeps,
	operationId: string,
	operation: string,
	holdId: string | null,
	now: EpochMs,
	status: 'cancelled'
): void {
	immediateTransaction(deps.db, (tx) => {
		updateOperation(tx, operationId, { status, completedAt: now });
	});
	if (holdId !== null) deps.credits.release({ holdId, reason: 'released' });
	deps.logger.emit('ai.operation.cancelled', { operationId, operation, status });
}

/** Moderación del proveedor: operación marcada sin contenido ni cobro. Aviso al umbral diario (FR-061, BE-FR-82). */
export async function settleFlagged(
	deps: AiDeps,
	ctx: ChatContext,
	operationId: string,
	operation: string,
	holdId: string | null,
	now: EpochMs,
	provider = 'openrouter'
): Promise<never> {
	const rejection = contentRejectionOf();
	immediateTransaction(deps.db, (tx) => {
		updateOperation(tx, operationId, {
			status: 'provider_error',
			flagged: true,
			errorCode: rejection.code,
			completedAt: now
		});
	});
	if (holdId !== null) deps.credits.release({ holdId, reason: 'released' });
	deps.logger.emit('ai.operation.flagged', { operationId, operation, provider });

	const count = countFlaggedSince(deps.db, ctx.userId, startOfMadridDay(now));
	if (count === numberSetting(deps, 'flagged_ops_alert_per_day')) {
		deps.logger.emit('ai.flagged.threshold_reached', { count });
		await raiseAlert(deps.alerts, {
			key: alertKeys.flagged(ctx.userId, civilDateOf(now)),
			detail: String(count)
		});
	}
	throw new AppError(rejection.code, rejection.details);
}

/** Todos los intentos fallaron: sin cobro, reserva liberada, y el error genérico que ve el cliente. */
export function settleFailed(
	deps: AiDeps,
	operationId: string,
	operation: string,
	holdId: string | null,
	now: EpochMs,
	code: 'PROVIDER_ERROR' | 'PROVIDER_TIMEOUT'
): never {
	immediateTransaction(deps.db, (tx) => {
		updateOperation(tx, operationId, {
			status: 'provider_error',
			errorCode: code,
			completedAt: now
		});
	});
	if (holdId !== null) deps.credits.release({ holdId, reason: 'released' });
	deps.logger.emit('ai.operation.failed', { operationId, operation, errorCode: code });
	throw new AppError(code);
}

interface SettleOk {
	readonly operationId: string;
	readonly operation: string;
	readonly holdId: string | null;
	readonly replay: boolean;
	readonly originalChargedMicro: number | null;
	readonly maxChargeMicro: number | undefined;
	readonly now: EpochMs;
	readonly result: Extract<ProviderResult, { kind: 'ok' }>;
	readonly holdMicro: number;
	readonly responseFormat: boolean;
}

/** Datos de una operación servida que hay que cobrar y cerrar (compartido por el chat, la transcripción y la imagen). */
export interface BillingInput {
	readonly operationId: string;
	readonly operation: string;
	readonly holdId: string | null;
	readonly replay: boolean;
	/** Máximo de cargo de la petición (BE-FR-106); `undefined`: sin límite. */
	readonly maxChargeMicro: number | undefined;
	readonly now: EpochMs;
	/** Reserva de la operación, que se usa si no hay coste conocido ni precio del modelo. */
	readonly holdMicro: number;
	readonly provider: 'openrouter' | 'mistral' | 'gemini' | 'openai';
	readonly model: string;
	readonly usedFallback: boolean;
	readonly inputTokens: number | null;
	readonly outputTokens: number | null;
	readonly truncated: boolean;
	readonly generationId: string | null;
	/** Coste real en micro-USD si lo conoce el llamante (Voxtral, o la respuesta del proveedor); `null` si hay que buscarlo. */
	readonly costMicroUsd: number | null;
	readonly audioMs: number | null;
	/** Caracteres de una operación de voz (se cobran por ellos); opcional: las demás no lo informan. */
	readonly characters?: number | null;
}

/**
 * Cobra y cierra una operación servida: coste real (el dado, `/generation`, o la estimación por el precio del modelo),
 * cobro y liberación de la reserva en la transacción 2, y cierre de la fila. Una repetición tras `undelivered` no cobra:
 * absorbe el coste (BE-FR-81 CA1). `delivered` es falso si el cliente se fue; la operación queda `undelivered` y cobrada.
 */
export async function billAndClose(
	deps: AiDeps,
	ctx: ChatContext,
	input: BillingInput
): Promise<{
	readonly delivered: boolean;
	readonly charged: number;
	readonly lowBalance: 'notified' | 'rearmed' | null;
}> {
	const delivered = !ctx.signal.aborted;
	const status: OperationStatus = delivered ? 'ok' : 'undelivered';

	let costMicroUsd = input.costMicroUsd;
	if (costMicroUsd === null && input.generationId !== null) {
		costMicroUsd = await deps.gateway.generationCostMicroUsd(
			input.generationId,
			AbortSignal.timeout(10_000)
		);
	}
	let costEstimated = false;
	if (
		costMicroUsd === null &&
		input.provider === 'openrouter' &&
		input.inputTokens !== null &&
		input.outputTokens !== null
	) {
		const price = pricesOf(deps.db, [input.model]).get(input.model);
		if (price !== undefined) {
			costEstimated = true;
			costMicroUsd = tokenCostMicroUsd(
				{ input: input.inputTokens, output: input.outputTokens },
				price
			);
			deps.logger.emit('ai.cost.estimated', {
				operationId: input.operationId,
				provider: 'openrouter',
				model: input.model
			});
		}
	}
	const priced =
		costMicroUsd === null
			? null
			: chargeFor(deps.pricing, {
					appId: ctx.appId,
					operationKey: input.operation,
					costMicroUsd,
					provider: input.provider
				});
	// Sin coste conocido ni precio del modelo, se cobra la reserva: es el máximo que se había acordado.
	const chargeMicro = priced?.chargeMicro ?? input.holdMicro;
	const fxRateId = priced?.fxRateId ?? null;

	// Transacción 2: cobro y liberación de la reserva, y cierre de la fila. Una repetición tras `undelivered` absorbe.
	const settled = immediateTransaction(deps.db, (tx: Tx) => {
		let lowBalance: 'notified' | 'rearmed' | null = null;
		let limitAbsorbed = 0;
		let charged = 0;
		let absorbed = 0;
		let absorbedReason: 'undelivered_replay' | 'debt_cap' | null = null;
		if (input.replay) {
			absorbed = chargeMicro;
			absorbedReason = 'undelivered_replay';
		} else if (input.holdId !== null) {
			// Primero el máximo de la petición y después `max_debt`, sobre el importe ya recortado.
			const limited = applyRequestLimit(chargeMicro, input.maxChargeMicro);
			limitAbsorbed = limited.limitAbsorbedMicro;
			const charge = deps.credits.chargeAndRelease({
				holdId: input.holdId,
				realCostMicro: limited.chargeMicro
			});
			if (!charge.ok) throw new AppError('INTERNAL_ERROR', { reason: 'hold_not_open' });
			lowBalance = charge.lowBalance;
			charged = charge.chargedMicro;
			absorbed = charge.absorbedMicro;
			// Lo que no cabe en el saldo ni en `max_debt` se registra con su causa (BE-FR-17); la tabla la exige.
			if (absorbed > 0) absorbedReason = 'debt_cap';
		}
		const patch: OperationPatch = {
			status,
			provider: input.provider,
			model: input.model,
			usedFallback: input.usedFallback,
			inputTokens: input.inputTokens,
			outputTokens: input.outputTokens,
			audioMs: input.audioMs,
			characters: input.characters ?? null,
			costMicroUsd: toMicroUsd(costMicroUsd ?? 0),
			costEstimated,
			fxRateId,
			chargedMicro: toMicro(charged),
			absorbedMicro: toMicro(absorbed),
			absorbedReason,
			limitAbsorbedMicro: toMicro(limitAbsorbed),
			truncated: input.truncated,
			providerGenerationId: input.generationId,
			completedAt: input.now,
			errorCode: null
		};
		updateOperation(tx, input.operationId, patch);
		return { charged, limitAbsorbed, lowBalance };
	});
	if (settled.limitAbsorbed > 0) {
		deps.logger.emit('ai.charge.capped', {
			operationId: input.operationId,
			operation: input.operation
		});
	}
	if (settled.lowBalance === 'notified') await notifyLowBalance(deps, ctx.userId, input.now);
	return { delivered, charged: settled.charged, lowBalance: settled.lowBalance };
}

/**
 * Aviso de saldo bajo por email (BE-FR-49.7). Se envía después de confirmar el cobro: nunca dentro de su transacción. Un fallo del
 * proveedor no revierte nada (el estado ya quedó guardado); el aviso se registra como no enviado.
 */
export async function notifyLowBalance(
	deps: Pick<AiDeps, 'db' | 'notifications'>,
	userId: string,
	now: EpochMs
): Promise<void> {
	if (deps.notifications === undefined) return;
	const recipient = recipientOf(deps.db, userId);
	if (recipient === null) return;
	await sendAccountEmail(deps.notifications, {
		reason: 'low_balance',
		...recipient,
		idempotencyKey: `low-balance:${userId}:${String(now)}`
	});
}

/**
 * Respuesta del chat servida: cobro con `billAndClose`, salida con el texto y, con esquema, el JSON y su validez. Una
 * respuesta no válida se cobra igual (BE-FR-79 CA1). Si el cliente se fue, no hay respuesta.
 */
async function settleOk(
	deps: AiDeps,
	ctx: ChatContext,
	input: SettleOk
): Promise<ChatResponseBody | null> {
	const { outcome, attempt } = input.result;
	// El cobro es atómico: si falla, no hay cobro y la reserva sigue abierta, así que se libera como en el resto de fallos
	// inesperados en lugar de quedar retenida hasta el reinicio.
	let billing: Awaited<ReturnType<typeof billAndClose>>;
	try {
		billing = await billAndClose(deps, ctx, {
			operationId: input.operationId,
			operation: input.operation,
			holdId: input.holdId,
			replay: input.replay,
			maxChargeMicro: input.maxChargeMicro,
			now: input.now,
			holdMicro: input.holdMicro,
			provider: 'openrouter',
			model: outcome.model,
			usedFallback: attempt.isFallback,
			inputTokens: outcome.inputTokens,
			outputTokens: outcome.outputTokens,
			truncated: outcome.truncated,
			generationId: outcome.generationId,
			costMicroUsd: outcome.costMicroUsd,
			audioMs: null
		});
	} catch (error) {
		abandonUnexpected(deps, input.operationId, input.holdId, input.now);
		throw error;
	}

	if (!billing.delivered) {
		deps.logger.emit('ai.operation.cancelled', {
			operationId: input.operationId,
			operation: input.operation,
			status: 'undelivered'
		});
		return null;
	}

	// Salida: el texto y, con esquema, el JSON y su validez.
	let json: unknown = null;
	let structuredValid: boolean | null = null;
	if (input.responseFormat) {
		if (outcome.text === null || outcome.text.length === 0) {
			structuredValid = false;
			deps.logger.emit('ai.provider.invalid_response', {
				operationId: input.operationId,
				provider: 'openrouter',
				model: outcome.model,
				reason: 'empty'
			});
		} else {
			try {
				json = JSON.parse(outcome.text);
				structuredValid = true;
			} catch {
				structuredValid = false;
				deps.logger.emit('ai.provider.invalid_response', {
					operationId: input.operationId,
					provider: 'openrouter',
					model: outcome.model,
					reason: 'schema_invalid'
				});
			}
		}
	}
	const reason = outcome.truncated
		? 'truncated'
		: structuredValid === false
			? 'structured_invalid'
			: undefined;
	deps.logger.emit('ai.operation.completed', {
		operationId: input.operationId,
		operation: input.operation,
		status: 'ok',
		...(reason !== undefined ? { reason } : {}),
		provider: 'openrouter'
	});

	const view = deps.credits.getBalance(ctx.userId);
	return {
		text: outcome.text,
		json,
		structuredValid,
		toolCalls: outcome.toolCalls.length > 0 ? [...outcome.toolCalls] : null,
		truncated: outcome.truncated,
		operationId: input.operationId,
		chargedMicro: billing.charged,
		...originalChargeOf(input.originalChargedMicro),
		balance: {
			totalMicro: view.totalMicro,
			reservedMicro: view.reservedMicro,
			availableMicro: view.availableMicro,
			debtMicro: view.debtMicro
		},
		usage: { inputTokens: outcome.inputTokens, outputTokens: outcome.outputTokens }
	};
}

/** `originalChargedMicro` solo en la repetición gratuita (BE-FR-105): las demás respuestas no lo incluyen. */
export function originalChargeOf(micro: number | null): { originalChargedMicro?: number } {
	return micro === null ? {} : { originalChargedMicro: micro };
}

/** Arranque: las operaciones que quedaron en curso pasan a `interrupted`, sin cobro (FR-028, BE-FR-71). */
export function interruptOperationsOnStartup(deps: AiDeps): number {
	const count = immediateTransaction(deps.db, (tx) =>
		interruptInProgress(tx, toEpochMs(deps.clock.now()))
	);
	if (count > 0) deps.logger.emit('ai.operation.interrupted', { count });
	return count;
}

/** Actualiza la caché del catálogo con la última lectura del proveedor (BE-FR-80). */
export async function refreshModelCache(deps: AiDeps): Promise<'refreshed' | 'unavailable'> {
	const entries = await deps.gateway.listModels(AbortSignal.timeout(20_000));
	if (entries === null) return 'unavailable';
	const now = toEpochMs(deps.clock.now());
	const previous = new Map(readModelCache(deps.db).map((row) => [row.modelId, row.pricing]));
	immediateTransaction(deps.db, (tx) => {
		replaceModelCache(
			tx,
			entries.map((entry) => ({
				modelId: entry.id,
				pricing: {
					inputPerMTokMicroUsd: entry.inputPerMTokMicroUsd,
					outputPerMTokMicroUsd: entry.outputPerMTokMicroUsd
				},
				modalities: entry.inputModalities,
				supportedParameters: entry.supportedParameters
			})),
			now
		);
	});
	deps.logger.emit('ai.models.refreshed', { provider: 'openrouter', count: entries.length });
	await watchAssignedModels(deps, entries, previous);
	return 'refreshed';
}

/**
 * Vigila los modelos asignados tras una lectura del catálogo (T335): avisa una vez por cruce de un modelo retirado o de un
 * precio cambiado más del umbral, y rearma la alerta de los que vuelven a estar bien.
 */
async function watchAssignedModels(
	deps: AiDeps,
	entries: readonly ModelCatalogEntry[],
	previous: ReadonlyMap<string, ModelPricingJson>
): Promise<void> {
	const assigned = assignedModelsOf(deps.db);
	const operationOf = new Map(assigned.map((row) => [row.modelId, row.operationKey]));
	const current = new Map(
		entries.map((entry) => [
			entry.id,
			{
				catalog: {
					modalities: entry.inputModalities,
					supportedParameters: entry.supportedParameters,
					hasPrice: true
				},
				price: {
					inputPerMTokMicroUsd: entry.inputPerMTokMicroUsd,
					outputPerMTokMicroUsd: entry.outputPerMTokMicroUsd
				}
			}
		])
	);
	const issues = detectAssignedModelIssues({
		assigned: assigned.map((row) => ({ modelId: row.modelId, needs: row.capabilities })),
		current,
		previous,
		thresholdPpm: numberSetting(deps, 'model_price_change_alert_pct')
	});
	const flagged = new Set<string>();
	for (const issue of issues) {
		const operation = operationOf.get(issue.modelId) ?? '';
		if (issue.kind === 'retired') {
			flagged.add(alertKeys.modelRetired(issue.modelId));
			deps.logger.emit('ai.model.retired', { operation, model: issue.modelId });
			await raiseAlert(deps.alerts, {
				key: alertKeys.modelRetired(issue.modelId),
				detail: `Modelo asignado retirado o incompatible: ${issue.modelId}`
			});
		} else {
			flagged.add(alertKeys.modelPrice(issue.modelId));
			deps.logger.emit('ai.model.price_changed', { operation, model: issue.modelId });
			await raiseAlert(deps.alerts, {
				key: alertKeys.modelPrice(issue.modelId),
				detail: `Precio de ${issue.modelId} cambiado un ${String(issue.changePpm / 10_000)} %`
			});
		}
	}
	for (const modelId of operationOf.keys()) {
		for (const key of [alertKeys.modelRetired(modelId), alertKeys.modelPrice(modelId)]) {
			if (!flagged.has(key)) clearAlert(deps.alerts, key);
		}
	}
}
