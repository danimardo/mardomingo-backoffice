// Estado público con operaciones de voz (spec 002, fase 3; LV-FR-16, LV-FR-17; T045). Las capacidades y las voces se publican sin
// el proveedor ni su identificador de voz, y la tarifa por 1.000 caracteres sale de la misma fórmula del cobro.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { updateSetting } from '$lib/server/features/apps';
import { chargeFor } from '$lib/server/features/pricing';
import { appsTestContext } from '../../../../tests/builders/apps';
import { chatFixture, type ChatFixture } from '../../../../tests/builders/chat';
import { seedLexvox, seedLexvoxSpeech, type LexvoxSeed } from '../../../../tests/builders/lexvox';
import { publicAppStatusOf } from './app-status';

let f: ChatFixture;
let lexvox: LexvoxSeed;
let adminId: string;

function status() {
	const result = publicAppStatusOf(
		{ apps: f.deps.apps, ai: f.deps, pricing: f.deps.pricing },
		{
			appId: lexvox.appId,
			version: '1.0.0',
			now: 1_792_879_200_000,
			webBaseUrl: 'https://web.test'
		}
	);
	if (result === undefined) throw new Error('la app lexvox debía existir');
	return result;
}

beforeEach(() => {
	f = chatFixture();
	const ctx = appsTestContext(f.base.db);
	adminId = ctx.adminId;
	lexvox = seedLexvox(ctx);
	seedLexvoxSpeech(ctx, lexvox.appId);
});

afterEach(() => {
	f.close();
});

describe('voz en el estado público', () => {
	it('publica capacidades y voces de cada operación de voz, y nunca el proveedor ni el identificador de voz', () => {
		const { operations } = status();

		expect(operations['speech_eco']).toMatchObject({
			kind: 'speech',
			supportsMaxOutputTokens: false,
			speech: { maxSpeakers: 1, supportsSpeed: true, sampleRate: 24_000, languages: ['es', 'en'] }
		});
		expect(operations['speech_balanced']?.speech).toMatchObject({
			maxSpeakers: 2,
			maxCharsPerRequest: 20_000,
			maxTurnsPerRequest: 100,
			supportsSpeed: false
		});
		// Cada operación publica las voces de su proveedor: OpenAI 9 (v31–v39), Gemini 30 (v01–v30).
		expect(operations['speech_eco']?.speech?.voices.map((voice) => voice.id)).toEqual(
			Array.from({ length: 9 }, (_, i) => `v${String(31 + i)}`)
		);
		expect(operations['speech_balanced']?.speech?.voices).toHaveLength(30);

		const text = JSON.stringify(status());
		for (const secret of ['gemini-tts-test', 'openai-tts-test', 'providerVoice']) {
			expect(text).not.toContain(secret);
		}
		expect(JSON.stringify(operations['speech_balanced']?.speech)).not.toContain('"provider"');
	});

	it('las operaciones de texto no llevan campo speech', () => {
		expect(status().operations['translate_eco']).not.toHaveProperty('speech');
	});

	it('publica la tarifa por 1.000 caracteres con la fórmula del cobro, por proveedor', () => {
		const { pricing } = status();

		for (const [key, provider, setting] of [
			['speech_eco', 'openai', 15_000],
			['speech_balanced', 'gemini', 40_000]
		] as const) {
			const tariff = pricing.operations[key];
			expect(tariff?.kind).toBe('speech');
			const expected = chargeFor(f.deps.pricing, {
				appId: lexvox.appId,
				operationKey: key,
				costMicroUsd: setting,
				provider
			}).chargeMicro;
			expect(tariff).toMatchObject({ perThousandCharsMicro: expected });
			// Un cobro real nunca supera caracteres × tarifa más el redondeo.
			const characters = 2_314;
			const real = chargeFor(f.deps.pricing, {
				appId: lexvox.appId,
				operationKey: key,
				costMicroUsd: Math.ceil((characters * setting) / 1000),
				provider
			}).chargeMicro;
			const bound = (characters * expected) / 1000;
			expect(real).toBeLessThanOrEqual(Math.ceil(bound) + (tariff?.roundingMicro ?? 0));
		}
	});

	it('la versión de la tarifa cambia al cambiar el precio de la voz y no antes', () => {
		const before = status().pricing.version;
		expect(status().pricing.version).toBe(before);

		updateSetting(f.deps.apps, {
			actorId: adminId,
			key: 'tts_gemini_price_per_1k_chars_usd',
			value: 30_000,
			reason: 'Prueba del cambio de tarifa de voz'
		});

		expect(status().pricing.version).not.toBe(before);
	});
});
