// Límite de cargo por petición (BE-FR-106; LC-FR-05 a 10, 12, 15) contra SQLite real y los dobles de los proveedores: rechazo sin
// coste, recorte del cobro (también con deuda) y que una petición sin máximo se comporta como antes.
import { eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { FAKE_OK } from '$lib/server/adapters/openrouter/fake';
import { createFakeSynthesizer } from '$lib/server/adapters/speech/fake';
import { appOperations } from '$lib/server/features/apps/schema';
import { toMicro } from '$lib/shared/money';
import { eventsNamed } from '../../../../../tests/builders/fake-logger';
import {
	chatBody,
	chatFixture,
	SEEDED_MAX_COST_MICRO,
	WELCOME_MICRO,
	type ChatFixture
} from '../../../../../tests/builders/chat';
import { IMAGE_KEY, mediaFixture, TRANSCRIPTION_KEY } from '../../../../../tests/builders/media';
import { addSpeechOperation } from '../../../../../tests/builders/speech';
import { runImage, runTranscription } from './media';
import { aiOperations } from './schema';
import { runChat } from './service';
import { runSpeech } from './speech';

const anyNumber: unknown = expect.any(Number);

const KEY = '3f2b8c4e-1a2b-4c3d-8e9f-0a1b2c3d4e5f';
const CHARGE_MICRO = 776_480;
/** La operación sembrada no tiene precio de modelo: su estimación es el tope (12 créditos). */
const ESTIMATE_MICRO = SEEDED_MAX_COST_MICRO;

let f: ChatFixture;

beforeEach(() => {
	f = chatFixture();
});

afterEach(() => {
	f.close();
});

const chat = (maxChargeMicro?: number, key: string | null = null) =>
	runChat(f.deps, f.context({ idempotencyKey: key }), {
		...chatBody(),
		...(maxChargeMicro === undefined ? {} : { maxChargeMicro })
	});
const rows = () => f.base.db.select().from(aiOperations).all();
const rowOf = (id: string | undefined) =>
	f.base.db
		.select()
		.from(aiOperations)
		.where(eq(aiOperations.id, id ?? ''))
		.get();
const balance = () => f.base.credits.getBalance(f.userId);

const VOICE_BODY = {
	operation: 'speech_balanced',
	language: 'es',
	turns: [{ speaker: 'A' as const, text: 'Hola, bienvenidos al programa.' }],
	voices: { A: 'v01' }
};
const voiceDeps = () => ({ synthesizers: { gemini: createFakeSynthesizer(), openai: null } });

describe('rechazo por límite (LC-FR-06, 10)', () => {
	it('rechaza sin llamar al proveedor, sin reserva ni cargo, y deja la operación rechazada', async () => {
		await expect(chat(ESTIMATE_MICRO - 1)).rejects.toMatchObject({
			code: 'CHARGE_LIMIT_EXCEEDED',
			status: 413,
			details: { estimatedMicro: ESTIMATE_MICRO, maxChargeMicro: ESTIMATE_MICRO - 1 }
		});

		expect(f.gateway.chatCalls).toHaveLength(0);
		expect(balance()).toMatchObject({ totalMicro: WELCOME_MICRO, reservedMicro: 0 });
		expect(rows()).toEqual([
			expect.objectContaining({
				status: 'rejected',
				errorCode: 'CHARGE_LIMIT_EXCEEDED',
				holdMicro: null,
				chargedMicro: 0
			})
		]);
		expect(eventsNamed(f.base.logger, 'ai.operation.rejected')).toHaveLength(1);
	});

	it('la misma clave se ejecuta después con un máximo mayor', async () => {
		await expect(chat(1, KEY)).rejects.toMatchObject({ code: 'CHARGE_LIMIT_EXCEEDED' });

		const result = await chat(ESTIMATE_MICRO, KEY);

		expect(result?.chargedMicro).toBe(CHARGE_MICRO);
	});

	it('si se superan los dos máximos responde primero OPERATION_TOO_EXPENSIVE', async () => {
		addSpeechOperation(f.base.db, 'speech_balanced', 'gemini');
		f.base.db
			.update(appOperations)
			.set({ maxCostMicro: toMicro(1) })
			.where(eq(appOperations.key, 'speech_balanced'))
			.run();

		await expect(
			runSpeech(f.deps, voiceDeps(), f.context(), { ...VOICE_BODY, maxChargeMicro: 1 })
		).rejects.toMatchObject({
			code: 'OPERATION_TOO_EXPENSIVE',
			details: {
				estimatedMicro: anyNumber,
				maxMicro: anyNumber
			}
		});
	});

	it('el máximo no sustituye al saldo', async () => {
		f.close();
		f = chatFixture({ welcome: false });

		await expect(chat(ESTIMATE_MICRO)).rejects.toMatchObject({ code: 'INSUFFICIENT_BALANCE' });
	});

	it('una repetición gratuita no se rechaza por límite', async () => {
		const controller = new AbortController();
		f.gateway.afterNextAnswer(() => {
			controller.abort();
		});
		await runChat(
			f.deps,
			f.context({ idempotencyKey: KEY, signal: controller.signal }),
			chatBody()
		);

		const replay = await chat(1, KEY);

		expect(replay).toMatchObject({ chargedMicro: 0, originalChargedMicro: CHARGE_MICRO });
	});
});

describe('recorte del cobro (LC-FR-07, 08, SC-002, SC-004)', () => {
	/** 10.000 µUSD ≈ 19,4 créditos, por encima de la estimación. */
	const EXPENSIVE = { ...FAKE_OK, costMicroUsd: 10_000 };

	it('cobra como máximo el límite, registra el resto y guarda el coste completo', async () => {
		f.gateway.answerNext(EXPENSIVE);
		const unlimited = await chat();
		f.gateway.answerNext(EXPENSIVE);

		const result = await chat(13_000_000);

		expect(result?.chargedMicro).toBe(13_000_000);
		expect(rowOf(result?.operationId)).toMatchObject({
			chargedMicro: 13_000_000,
			limitAbsorbedMicro: (unlimited?.chargedMicro ?? 0) - 13_000_000,
			absorbedMicro: 0,
			absorbedReason: null,
			costMicroUsd: 10_000
		});
		expect(eventsNamed(f.base.logger, 'ai.charge.capped')).toHaveLength(1);
	});

	it('con un máximo superior al coste real cobra el coste real', async () => {
		const result = await chat(ESTIMATE_MICRO);

		expect(result?.chargedMicro).toBe(CHARGE_MICRO);
		expect(rowOf(result?.operationId)?.limitAbsorbedMicro).toBe(0);
		expect(eventsNamed(f.base.logger, 'ai.charge.capped')).toHaveLength(0);
	});

	it('primero recorta al máximo y después aplica max_debt; cada parte con su causa', async () => {
		f.gateway.answerNext({ ...FAKE_OK, costMicroUsd: 1_000_000 });

		const result = await chat(1_300_000_000);

		expect(result?.chargedMicro).toBe(WELCOME_MICRO + 200_000_000);
		const row = rowOf(result?.operationId);
		expect(row).toMatchObject({ absorbedMicro: 100_000_000, absorbedReason: 'debt_cap' });
		expect(row?.limitAbsorbedMicro).toBeGreaterThan(0);
		expect(balance().debtMicro).toBe(200_000_000);
	});

	it('el cargo recortado es el cargo original de la clave', async () => {
		const controller = new AbortController();
		f.gateway.answerNext(EXPENSIVE);
		f.gateway.afterNextAnswer(() => {
			controller.abort();
		});
		await runChat(f.deps, f.context({ idempotencyKey: KEY, signal: controller.signal }), {
			...chatBody(),
			maxChargeMicro: 13_000_000
		});

		expect(await chat(undefined, KEY)).toMatchObject({ originalChargedMicro: 13_000_000 });
	});
});

describe('los demás endpoints (LC-FR-05)', () => {
	it('voz rechaza por debajo del coste exacto y cobra con un máximo igual', async () => {
		addSpeechOperation(f.base.db, 'speech_balanced', 'gemini');
		const speech = voiceDeps();

		const rejected = await runSpeech(f.deps, speech, f.context(), {
			...VOICE_BODY,
			maxChargeMicro: 1
		}).catch((e: unknown) => e);
		expect(rejected).toMatchObject({ code: 'CHARGE_LIMIT_EXCEEDED' });
		const estimatedMicro = detailsOf(rejected);

		const served = await runSpeech(f.deps, speech, f.context(), {
			...VOICE_BODY,
			maxChargeMicro: estimatedMicro
		});
		expect(served?.chargedMicro).toBe(estimatedMicro);
	});

	it('imagen y transcripción rechazan sin llamar al proveedor', async () => {
		const m = await mediaFixture();
		try {
			await expect(
				runImage(m.chat.deps, m.chat.context(), {
					operation: IMAGE_KEY,
					prompt: 'Un faro',
					maxChargeMicro: 1
				})
			).rejects.toMatchObject({ code: 'CHARGE_LIMIT_EXCEEDED' });
			await expect(
				runTranscription(m.chat.deps, m.media, m.chat.context(), {
					operation: TRANSCRIPTION_KEY,
					audio: await m.audio('corto.webm'),
					maxChargeMicro: 1
				})
			).rejects.toMatchObject({ code: 'CHARGE_LIMIT_EXCEEDED' });
			expect(m.chat.gateway.chatCalls).toHaveLength(0);
			expect(m.transcriber.calls).toHaveLength(0);
		} finally {
			m.close();
		}
	});
});

function detailsOf(error: unknown): number {
	if (typeof error !== 'object' || error === null || !('details' in error)) return 0;
	const details = error.details;
	if (typeof details !== 'object' || details === null || !('estimatedMicro' in details)) return 0;
	return typeof details.estimatedMicro === 'number' ? details.estimatedMicro : 0;
}
