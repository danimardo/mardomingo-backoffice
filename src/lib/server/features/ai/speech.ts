// `POST /ai/speech` (spec 002, fase 3; LV-FR-14 a LV-FR-18; ADR 0012; T044). Síntesis de voz de uno o dos hablantes. Reutiliza el
// flujo común de `service.ts` (admisión, reserva, cobro y cierre) y copia la forma de `runTranscription`: lo propio es que el coste
// es exacto de antemano (caracteres × tarifa del proveedor), así que se reserva ese importe y se cobra el mismo. Nunca se guarda ni
// se registra el texto ni el audio: solo el número de caracteres y la duración.
import { immediateTransaction } from '$lib/server/db/tx';
import type {
	SpeakerLabel,
	SpeechSynthesizer,
	SpeechSynthesizers,
	SynthesizeFailure
} from '$lib/server/adapters/speech/synthesizer';
import { chatOperationOf } from '$lib/server/features/apps';
import { guardAccessAndBrake, guardFrequency } from '$lib/server/features/protections';
import { chargeFor, checkMaxCost } from '$lib/server/features/pricing';
import { AppError } from '$lib/server/shared/errors';
import { toMicro } from '$lib/shared/money';
import { toEpochMs } from '$lib/shared/time';
import { reserveRejection } from './balance-details';
import type { SpeechRequestBody, SpeechResponseBody } from './contract';
import { checkSpeechAudio } from './domain/audio-check';
import { speechCostMicroUsd } from './domain/speech-cost';
import { checkSpeechInput } from './domain/speech-input';
import { resolveVoice } from './domain/voices';
import { insertOperation, updateOperation } from './repository';
import {
	abandonUnexpected,
	admissionOf,
	billAndClose,
	guardRequestLimit,
	numberSetting,
	originalChargeOf,
	protectionsOf,
	reject,
	rowOf,
	settleAbandoned,
	settleFailed,
	settleFlagged,
	waitAbortable,
	type AiDeps,
	type ChatContext
} from './service';

/** Los sintetizadores de voz (`null` si no hay clave del proveedor). */
export interface SpeechDeps {
	readonly synthesizers: SpeechSynthesizers;
}

/** Pausa antes del único reintento de un fallo transitorio del proveedor, y margen mínimo para intentarlo. */
const RETRY_WAIT_MS = 1_000;
const RETRY_MIN_REMAINING_MS = 5_000;

const PRICE_KEYS = Object.freeze({
	gemini: 'tts_gemini_price_per_1k_chars_usd',
	openai: 'tts_openai_price_per_1k_chars_usd'
} as const);

/**
 * Sintetiza el diálogo. Devuelve `null` si el cliente se fue antes de recibirlo (la operación queda `cancelled` sin cobro, o
 * `undelivered` si el proveedor ya había respondido).
 */
export async function runSpeech(
	deps: AiDeps,
	speech: SpeechDeps,
	ctx: ChatContext,
	input: SpeechRequestBody
): Promise<SpeechResponseBody | null> {
	const protections = protectionsOf(deps);
	guardAccessAndBrake(protections, {
		endpoint: 'ai',
		appId: ctx.appId,
		appVersion: ctx.appVersion,
		userId: ctx.userId
	});
	// Una síntesis larga ocupa una ranura de concurrencia, como la transcripción (BE-FR-43). Se libera en cualquier camino.
	const slot = { release: (): void => undefined };
	const admitFrequency = (): void => {
		slot.release = guardFrequency(protections, {
			appId: ctx.appId,
			userId: ctx.userId,
			transcription: true
		});
	};
	try {
		return await speechFlow(deps, speech, ctx, input, admitFrequency);
	} finally {
		slot.release();
	}
}

async function speechFlow(
	deps: AiDeps,
	speech: SpeechDeps,
	ctx: ChatContext,
	input: SpeechRequestBody,
	admitFrequency: () => void
): Promise<SpeechResponseBody | null> {
	const now = toEpochMs(deps.clock.now());
	const { replay, originalChargedMicro } = admissionOf(deps, ctx, input.operation, now);

	const op = chatOperationOf(deps.apps, ctx.appId, input.operation);
	if (op === undefined || !op.active || op.kind !== 'speech' || op.speech === null) {
		reject(deps, input.operation, 'unknown_operation', 'VALIDATION_ERROR', { field: 'operation' });
	}
	const config = op.speech;
	const model = op.model;
	if (model === null) reject(deps, input.operation, 'unknown_operation', 'VALIDATION_ERROR');

	const checked = checkSpeechInput({
		capabilities: config,
		body: {
			language: input.language,
			turns: input.turns,
			voices: definedVoices(input.voices),
			speed: input.speed
		}
	});
	if (!checked.ok) {
		reject(
			deps,
			input.operation,
			checked.code === 'PAYLOAD_TOO_LARGE' ? 'payload_too_large' : 'validation',
			checked.code,
			checked.details
		);
	}
	const { characters } = checked;

	// Cada hablante necesita una voz del catálogo del proveedor de la operación: sin voz, error de validación; inexistente o
	// retirada, VOICE_UNAVAILABLE.
	const providerVoices: Partial<Record<SpeakerLabel, string>> = {};
	for (const speaker of checked.speakers) {
		const id = input.voices[speaker];
		if (id === undefined)
			reject(deps, input.operation, 'validation', 'VALIDATION_ERROR', { field: 'voices' });
		const resolved = resolveVoice(config.provider, id);
		if (!resolved.ok) {
			reject(deps, input.operation, 'validation', 'VOICE_UNAVAILABLE', { field: 'voices' });
		}
		providerVoices[speaker] = resolved.providerVoice;
	}

	const synthesizer: SpeechSynthesizer | null = speech.synthesizers[config.provider];
	if (synthesizer === null) {
		reject(deps, input.operation, 'provider_not_configured', 'PROVIDER_ERROR', {
			retryable: false
		});
	}

	admitFrequency();

	// Coste exacto de antemano: se reserva y se cobra lo mismo. Si supera el tope de la operación, se rechaza sin reservar.
	const costMicroUsd = speechCostMicroUsd({
		characters,
		pricePer1kCharsMicroUsd: numberSetting(deps, PRICE_KEYS[config.provider])
	});
	const estimateMicro = chargeFor(deps.pricing, {
		appId: ctx.appId,
		operationKey: input.operation,
		costMicroUsd,
		provider: config.provider
	}).chargeMicro;
	const operationId = deps.ids('op');
	if (!checkMaxCost({ estimatedMicro: estimateMicro, maxMicro: op.maxCostMicro }).ok) {
		immediateTransaction(deps.db, (tx) => {
			insertOperation(
				tx,
				rowOf(ctx, op, operationId, ctx.idempotencyKey, now, 'rejected', 'OPERATION_TOO_EXPENSIVE')
			);
		});
		reject(deps, input.operation, 'operation_too_expensive', 'OPERATION_TOO_EXPENSIVE', {
			estimatedMicro: estimateMicro,
			maxMicro: op.maxCostMicro
		});
	}
	guardRequestLimit(deps, ctx, op, {
		operation: input.operation,
		estimateMicro,
		maxChargeMicro: input.maxChargeMicro,
		replay,
		now
	});

	// Transacción 1: fila en curso y reserva (BE-FR-71). Una repetición tras `undelivered` no reserva.
	const holdAmount = Math.max(1, estimateMicro);
	const reserved = immediateTransaction(deps.db, (tx) => {
		insertOperation(tx, rowOf(ctx, op, operationId, ctx.idempotencyKey, now, 'in_progress', null));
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
		const rejection = reserveRejection(reserved.outcome);
		throw new AppError(rejection.code, rejection.details);
	}
	const holdId = reserved.holdId;
	deps.logger.emit('ai.operation.started', { operationId, operation: input.operation });

	try {
		// Proveedor, fuera de transacción. Un reintento como máximo, solo ante un fallo transitorio y con margen de tiempo.
		const startedAt = Date.now();
		let outcome = await synthesizeOnce(synthesizer, input, model, providerVoices, {
			timeoutMs: op.timeoutMs,
			signal: ctx.signal
		});
		if (
			outcome.status === 'error' &&
			(outcome.reason === 'unavailable' || outcome.reason === 'http') &&
			!ctx.signal.aborted
		) {
			const remaining = op.timeoutMs - (Date.now() - startedAt) - RETRY_WAIT_MS;
			if (remaining >= RETRY_MIN_REMAINING_MS) {
				deps.logger.emit('ai.provider.retry', {
					operationId,
					provider: config.provider,
					attempt: 1,
					httpStatus: outcome.httpStatus,
					errorCode: outcome.reason
				});
				await waitAbortable(RETRY_WAIT_MS, ctx.signal);
				if (!isAborted(ctx.signal)) {
					outcome = await synthesizeOnce(synthesizer, input, model, providerVoices, {
						timeoutMs: remaining,
						signal: ctx.signal
					});
				}
			}
		}

		if (ctx.signal.aborted || (outcome.status === 'error' && outcome.reason === 'aborted')) {
			settleAbandoned(deps, operationId, input.operation, holdId, now, 'cancelled');
			return null;
		}
		if (outcome.status === 'error') {
			return await failureOf(deps, ctx, {
				operationId,
				operation: input.operation,
				holdId,
				now,
				provider: config.provider,
				reason: outcome.reason,
				httpStatus: outcome.httpStatus
			});
		}
		if (outcome.sampleRate !== config.sampleRate) {
			return settleFailed(deps, operationId, input.operation, holdId, now, 'PROVIDER_ERROR');
		}

		// El audio ha de ser plausible (no vacío, no silencioso, con una duración acorde al texto): si no, 502 sin cobro.
		const audio = checkSpeechAudio({
			pcm: outcome.pcm,
			characters,
			...(input.speed === undefined ? {} : { speed: input.speed })
		});
		if (!audio.ok) {
			deps.logger.emit('ai.provider.invalid_response', {
				operationId,
				provider: config.provider,
				model,
				reason: 'empty'
			});
			return settleFailed(deps, operationId, input.operation, holdId, now, 'PROVIDER_ERROR');
		}

		const billing = await billAndClose(deps, ctx, {
			operationId,
			operation: input.operation,
			holdId,
			replay,
			maxChargeMicro: input.maxChargeMicro,
			now,
			holdMicro: holdAmount,
			provider: config.provider,
			model,
			usedFallback: false,
			inputTokens: null,
			outputTokens: null,
			truncated: false,
			generationId: null,
			costMicroUsd,
			audioMs: audio.durationMs,
			characters
		});
		if (!billing.delivered) {
			deps.logger.emit('ai.operation.cancelled', {
				operationId,
				operation: input.operation,
				status: 'undelivered'
			});
			return null;
		}
		deps.logger.emit('ai.operation.completed', {
			operationId,
			operation: input.operation,
			status: 'ok',
			provider: config.provider
		});
		const view = deps.credits.getBalance(ctx.userId);
		return {
			audio: Buffer.from(outcome.pcm).toString('base64'),
			format: 'pcm_s16le_24000_mono',
			durationMs: audio.durationMs,
			characters,
			operationId,
			chargedMicro: billing.charged,
			...originalChargeOf(originalChargedMicro),
			balance: {
				totalMicro: view.totalMicro,
				reservedMicro: view.reservedMicro,
				availableMicro: view.availableMicro,
				debtMicro: view.debtMicro
			},
			usage: { characters }
		};
	} catch (error) {
		if (!(error instanceof AppError)) abandonUnexpected(deps, operationId, holdId, now);
		throw error;
	}
}

function synthesizeOnce(
	synthesizer: SpeechSynthesizer,
	input: SpeechRequestBody,
	model: string,
	voices: Partial<Record<SpeakerLabel, string>>,
	options: { readonly timeoutMs: number; readonly signal: AbortSignal }
): ReturnType<SpeechSynthesizer['synthesize']> {
	return synthesizer.synthesize({
		model,
		language: input.language,
		turns: input.turns,
		voices,
		speed: input.speed ?? null,
		timeoutMs: options.timeoutMs,
		signal: options.signal
	});
}

/** Traduce un fallo del proveedor al cierre de la operación y al error que ve el cliente. Nunca devuelve. */
async function failureOf(
	deps: AiDeps,
	ctx: ChatContext,
	input: {
		readonly operationId: string;
		readonly operation: string;
		readonly holdId: string | null;
		readonly now: ReturnType<typeof toEpochMs>;
		readonly provider: 'gemini' | 'openai';
		readonly reason: SynthesizeFailure;
		readonly httpStatus: number | null;
	}
): Promise<never> {
	if (input.reason === 'rejected') {
		return settleFlagged(
			deps,
			ctx,
			input.operationId,
			input.operation,
			input.holdId,
			input.now,
			input.provider
		);
	}
	if (input.reason === 'billing') {
		deps.logger.emit('ai.provider.billing_error', {
			provider: input.provider,
			httpStatus: input.httpStatus
		});
	}
	return settleFailed(
		deps,
		input.operationId,
		input.operation,
		input.holdId,
		input.now,
		input.reason === 'timeout' ? 'PROVIDER_TIMEOUT' : 'PROVIDER_ERROR'
	);
}

/** Voces sin los hablantes que el cliente no envió (con `exactOptionalPropertyTypes`, `undefined` no equivale a ausente). */
function definedVoices(voices: SpeechRequestBody['voices']): Partial<Record<SpeakerLabel, string>> {
	const result: Partial<Record<SpeakerLabel, string>> = {};
	if (voices.A !== undefined) result.A = voices.A;
	if (voices.B !== undefined) result.B = voices.B;
	return result;
}

/** La señal puede haberse activado durante una espera: se lee de nuevo, sin el estrechamiento de tipos de una lectura anterior. */
function isAborted(signal: AbortSignal): boolean {
	return signal.aborted;
}
