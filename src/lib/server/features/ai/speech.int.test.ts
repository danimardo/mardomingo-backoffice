// Voz (`/ai/speech`) contra SQLite real y el simulador de síntesis (spec 002, T044; LV-FR-14 a LV-FR-18). Cubre el cobro exacto
// por caracteres, los límites de la operación, las voces, los fallos del proveedor (sin cobro) y la cancelación. El texto y el
// audio nunca se guardan: la fila solo lleva el número de caracteres y la duración.
import { eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createFakeSynthesizer, type FakeSynthesizer } from '$lib/server/adapters/speech/fake';
import { appOperations } from '$lib/server/features/apps/schema';
import { chargeFor } from '$lib/server/features/pricing';
import { toMicro } from '$lib/shared/money';
import { eventsNamed } from '../../../../../tests/builders/fake-logger';
import { chatFixture, type ChatFixture } from '../../../../../tests/builders/chat';
import { SEEDED_APP_ID } from '../../../../../tests/setup/integration.global-setup';
import type { SpeechRequestBody } from './contract';
import { aiOperations } from './schema';
import { runSpeech, type SpeechDeps } from './speech';

const KEY = 'speech_balanced';
const ONE_SPEAKER_KEY = 'speech_eco';

let f: ChatFixture;
let gemini: FakeSynthesizer;
let openai: FakeSynthesizer;
let speech: SpeechDeps;

function addOperation(
	key: string,
	provider: 'gemini' | 'openai',
	overrides: { maxSpeakers?: 1 | 2; timeoutMs?: number; maxChars?: number } = {}
): void {
	f.base.db
		.insert(appOperations)
		.values({
			id: `aop_${key}`,
			appId: SEEDED_APP_ID,
			key,
			name: key,
			kind: 'speech',
			mode: 'libre',
			model: `${provider}-tts-test`,
			maxCostMicro: toMicro(500_000_000),
			timeoutMs: overrides.timeoutMs ?? 5_000,
			capabilities: { image_input: false, structured_output: false, tools: false },
			speechConfig: {
				provider,
				maxSpeakers: overrides.maxSpeakers ?? 2,
				maxTurnsPerRequest: 6,
				maxCharsPerRequest: overrides.maxChars ?? 400,
				supportsSpeed: provider === 'openai',
				sampleRate: 24_000,
				languages: ['es', 'en']
			},
			active: true
		})
		.run();
}

beforeEach(() => {
	f = chatFixture();
	gemini = createFakeSynthesizer();
	openai = createFakeSynthesizer();
	speech = { synthesizers: { gemini, openai } };
	addOperation(KEY, 'gemini');
	addOperation(ONE_SPEAKER_KEY, 'openai', { maxSpeakers: 1 });
});

afterEach(() => {
	f.close();
});

function body(overrides: Partial<SpeechRequestBody> = {}): SpeechRequestBody {
	return {
		operation: KEY,
		language: 'es',
		turns: [
			{ speaker: 'A', text: 'Hola, bienvenidos al programa.' },
			{ speaker: 'B', text: 'Gracias por invitarme.' }
		],
		voices: { A: 'v01', B: 'v02' },
		...overrides
	};
}

function rows() {
	return f.base.db.select().from(aiOperations).all();
}

function balance(): number {
	return f.deps.credits.getBalance(f.userId).totalMicro;
}

describe('voz (/ai/speech)', () => {
	it('sintetiza, cobra exactamente los caracteres de la tarifa y guarda solo caracteres y duración', async () => {
		const before = balance();
		const characters = 'Hola, bienvenidos al programa.Gracias por invitarme.'.length;
		const expected = chargeFor(f.deps.pricing, {
			appId: SEEDED_APP_ID,
			operationKey: KEY,
			costMicroUsd: Math.ceil((characters * 20_000) / 1000),
			provider: 'gemini'
		}).chargeMicro;

		const result = await runSpeech(f.deps, speech, f.context(), body());

		expect(result).toMatchObject({
			format: 'pcm_s16le_24000_mono',
			characters,
			chargedMicro: expected,
			usage: { characters }
		});
		const bytes = Buffer.from(result?.audio ?? '', 'base64');
		expect(bytes.length).toBeGreaterThan(0);
		expect(bytes.length / 2 / 24_000).toBeCloseTo((result?.durationMs ?? 0) / 1000, 2);
		expect(before - balance()).toBe(expected);
		expect(rows()).toEqual([
			expect.objectContaining({
				status: 'ok',
				provider: 'gemini',
				model: 'gemini-tts-test',
				characters,
				chargedMicro: expected,
				audioMs: result?.durationMs
			})
		]);
		// El proveedor recibe su identificador de voz, nunca el propio.
		expect(gemini.calls[0]?.voices).toEqual({ A: 'Zephyr', B: 'Puck' });
	});

	it('una operación inexistente o que no es de voz responde VALIDATION_ERROR en operation', async () => {
		await expect(
			runSpeech(f.deps, speech, f.context(), body({ operation: 'no_existe' }))
		).rejects.toMatchObject({ code: 'VALIDATION_ERROR', details: { field: 'operation' } });
		await expect(
			runSpeech(f.deps, speech, f.context(), body({ operation: 'improve' }))
		).rejects.toMatchObject({ code: 'VALIDATION_ERROR', details: { field: 'operation' } });
		expect(rows()).toHaveLength(0);
	});

	it('una voz inexistente o de otro proveedor responde VOICE_UNAVAILABLE, sin fila ni llamada', async () => {
		await expect(
			runSpeech(f.deps, speech, f.context(), body({ voices: { A: 'v99', B: 'v02' } }))
		).rejects.toMatchObject({ code: 'VOICE_UNAVAILABLE' });
		await expect(
			runSpeech(f.deps, speech, f.context(), body({ voices: { A: 'v31', B: 'v02' } }))
		).rejects.toMatchObject({ code: 'VOICE_UNAVAILABLE' });
		expect(gemini.calls).toHaveLength(0);
		expect(rows()).toHaveLength(0);
	});

	it('un hablante sin voz es un error de validación en voices', async () => {
		await expect(
			runSpeech(f.deps, speech, f.context(), body({ voices: { A: 'v01' } }))
		).rejects.toMatchObject({ code: 'VALIDATION_ERROR', details: { field: 'voices.B' } });
	});

	it('los límites de la operación se rechazan con PAYLOAD_TOO_LARGE y su detalle', async () => {
		await expect(
			runSpeech(
				f.deps,
				speech,
				f.context(),
				body({ turns: [{ speaker: 'A', text: 'x'.repeat(401) }], voices: { A: 'v01' } })
			)
		).rejects.toMatchObject({ code: 'PAYLOAD_TOO_LARGE', details: { maxChars: 400 } });
		await expect(
			runSpeech(
				f.deps,
				speech,
				f.context(),
				body({ operation: ONE_SPEAKER_KEY, voices: { A: 'v31', B: 'v32' } })
			)
		).rejects.toMatchObject({ code: 'PAYLOAD_TOO_LARGE', details: { maxSpeakers: 1 } });
		expect(rows()).toHaveLength(0);
	});

	it('la velocidad solo se admite si la operación la soporta', async () => {
		await expect(
			runSpeech(f.deps, speech, f.context(), body({ speed: 1.2 }))
		).rejects.toMatchObject({ code: 'VALIDATION_ERROR', details: { field: 'speed' } });
		const result = await runSpeech(
			f.deps,
			speech,
			f.context(),
			body({
				operation: ONE_SPEAKER_KEY,
				turns: [{ speaker: 'A', text: 'Hola, buenos días a todos.' }],
				voices: { A: 'v31' },
				speed: 1.5
			})
		);
		expect(result).not.toBeNull();
		expect(openai.calls[0]?.speed).toBe(1.5);
	});

	it('sin saldo suficiente responde INSUFFICIENT_BALANCE y no llama al proveedor', async () => {
		f.close();
		f = chatFixture({ welcome: false });
		gemini = createFakeSynthesizer();
		speech = { synthesizers: { gemini, openai } };
		addOperation(KEY, 'gemini');

		await expect(runSpeech(f.deps, speech, f.context(), body())).rejects.toMatchObject({
			code: 'INSUFFICIENT_BALANCE'
		});
		expect(gemini.calls).toHaveLength(0);
	});

	it('si el coste supera el tope de la operación, OPERATION_TOO_EXPENSIVE sin reservar', async () => {
		f.base.db
			.update(appOperations)
			.set({ maxCostMicro: toMicro(1) })
			.where(eq(appOperations.key, KEY))
			.run();
		await expect(runSpeech(f.deps, speech, f.context(), body())).rejects.toMatchObject({
			code: 'OPERATION_TOO_EXPENSIVE'
		});
		expect(gemini.calls).toHaveLength(0);
	});

	it('un fallo del proveedor devuelve PROVIDER_ERROR, no cobra y deja la fila cerrada', async () => {
		const before = balance();
		await expect(
			runSpeech(
				f.deps,
				speech,
				f.context(),
				body({
					turns: [{ speaker: 'A', text: '[[fail:provider]] Hola a todos.' }],
					voices: { A: 'v01' }
				})
			)
		).rejects.toMatchObject({ code: 'PROVIDER_ERROR' });
		expect(balance()).toBe(before);
		expect(f.deps.credits.getBalance(f.userId).reservedMicro).toBe(0);
		expect(rows()).toEqual([
			expect.objectContaining({
				status: 'provider_error',
				errorCode: 'PROVIDER_ERROR',
				chargedMicro: 0
			})
		]);
	});

	it('un fallo transitorio se reintenta una vez cuando queda tiempo, y se cobra una sola vez', async () => {
		addOperation('speech_long', 'gemini', { timeoutMs: 60_000 });
		const before = balance();
		gemini.answerNext({ status: 'error', reason: 'http', httpStatus: 503 });

		const result = await runSpeech(f.deps, speech, f.context(), body({ operation: 'speech_long' }));

		expect(result).not.toBeNull();
		expect(gemini.calls).toHaveLength(2);
		expect(before - balance()).toBe(result?.chargedMicro);
		expect(rows()).toHaveLength(1);
	});

	it('el audio vacío o silencioso es un 502 sin cobro', async () => {
		for (const marker of ['empty', 'silent']) {
			const before = balance();
			await expect(
				runSpeech(
					f.deps,
					speech,
					f.context(),
					body({
						turns: [{ speaker: 'A', text: `[[fail:${marker}]] Hola a todos los presentes.` }],
						voices: { A: 'v01' }
					})
				)
			).rejects.toMatchObject({ code: 'PROVIDER_ERROR' });
			expect(balance()).toBe(before);
		}
	});

	it('el tiempo agotado devuelve PROVIDER_TIMEOUT sin cobro', async () => {
		const before = balance();
		await expect(
			runSpeech(
				f.deps,
				speech,
				f.context(),
				body({
					turns: [{ speaker: 'A', text: '[[fail:timeout]] Hola a todos.' }],
					voices: { A: 'v01' }
				})
			)
		).rejects.toMatchObject({ code: 'PROVIDER_TIMEOUT' });
		expect(balance()).toBe(before);
	});

	it('la moderación del proveedor marca la operación, no cobra y no se puede reintentar', async () => {
		const before = balance();
		await expect(
			runSpeech(
				f.deps,
				speech,
				f.context(),
				body({
					turns: [{ speaker: 'A', text: '[[fail:rejected]] Hola a todos.' }],
					voices: { A: 'v01' }
				})
			)
		).rejects.toMatchObject({ code: 'PROVIDER_ERROR', details: { retryable: false } });
		expect(balance()).toBe(before);
		expect(rows()).toEqual([expect.objectContaining({ status: 'provider_error', flagged: true })]);
		expect(eventsNamed(f.base.logger, 'ai.operation.flagged')).toHaveLength(1);
	});

	it('un error de facturación del proveedor se registra y no cobra', async () => {
		await expect(
			runSpeech(
				f.deps,
				speech,
				f.context(),
				body({
					turns: [{ speaker: 'A', text: '[[fail:billing]] Hola a todos.' }],
					voices: { A: 'v01' }
				})
			)
		).rejects.toMatchObject({ code: 'PROVIDER_ERROR' });
		const events = eventsNamed(f.base.logger, 'ai.provider.billing_error');
		expect(events).toHaveLength(1);
		expect(events[0]?.fields).toMatchObject({ provider: 'gemini', httpStatus: 429 });
	});

	it('sin la clave del proveedor, PROVIDER_ERROR no reintentable antes de reservar nada', async () => {
		speech = { synthesizers: { gemini: null, openai } };
		await expect(runSpeech(f.deps, speech, f.context(), body())).rejects.toMatchObject({
			code: 'PROVIDER_ERROR',
			details: { retryable: false }
		});
		expect(rows()).toHaveLength(0);
	});

	it('si el cliente se va mientras se sintetiza, la operación queda cancelada sin cobro', async () => {
		const before = balance();
		const controller = new AbortController();
		gemini.holdNext();
		const pending = runSpeech(f.deps, speech, f.context({ signal: controller.signal }), body());
		while (gemini.held.length === 0) await new Promise((resolve) => setImmediate(resolve));
		controller.abort();

		expect(await pending).toBeNull();
		expect(balance()).toBe(before);
		expect(f.deps.credits.getBalance(f.userId).reservedMicro).toBe(0);
		expect(rows()).toEqual([expect.objectContaining({ status: 'cancelled', chargedMicro: 0 })]);
	});

	it('ni el texto ni el audio quedan en ninguna tabla', async () => {
		const text = 'Texto secreto de la prueba de privacidad.';
		await runSpeech(
			f.deps,
			speech,
			f.context(),
			body({ turns: [{ speaker: 'A', text }], voices: { A: 'v01' } })
		);
		const sqlite = f.base.database.sqlite;
		const everything = sqlite
			.prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
			.pluck()
			.all()
			.map(String)
			.map((name) => JSON.stringify(sqlite.prepare(`SELECT * FROM "${name}"`).all()))
			.join('\n');
		expect(everything).not.toContain('Texto secreto');
		for (const event of f.base.logger.events) {
			expect(JSON.stringify(event)).not.toContain('Texto secreto');
		}
	});
});
