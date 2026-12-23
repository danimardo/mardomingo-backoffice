// Compatibilidad de `GET /api/v1/app/status` (spec 002, LV-FR-11, B-14, B-15; T051): todos los campos anteriores a la spec
// siguen presentes con el mismo tipo y los nuevos son aditivos. Es lo que protege a un cliente que valida la forma (una app
// ya publicada no entiende un campo que desaparece o cambia de tipo). Anónimo, sin sesión, y sin modelo ni proveedor.
import { describe, expect, inject, it } from 'vitest';
import { z } from 'zod';
import { send } from './client';

const baseUrl = inject('httpBaseUrl');
const apiHost = new URL(baseUrl).host;

const AdditiveStatus = z.object({
	schemaVersion: z.number().int(),
	supportsMaxChargeMicro: z.literal(true),
	limits: z.object({
		requestsPerMinute: z.number().int(),
		maxConcurrent: z.number().int().nullable(),
		maxTextChars: z.number().int(),
		maxImageMb: z.number().int()
	}),
	operations: z.record(
		z.string(),
		z.object({
			kind: z.enum(['chat', 'transcription', 'image', 'speech']),
			supportsImageInput: z.boolean(),
			supportsMaxOutputTokens: z.boolean(),
			maxCostMicro: z.number().int(),
			// Solo las operaciones de voz (spec 002, fase 3); opcional: no rompe a un cliente anterior.
			speech: z
				.object({
					maxSpeakers: z.union([z.literal(1), z.literal(2)]),
					voices: z.array(z.object({ id: z.string(), name: z.string(), description: z.string() }))
				})
				.optional()
		})
	),
	pricing: z.object({
		version: z.string().regex(/^[0-9a-f]{8}$/),
		operations: z.record(z.string(), z.unknown())
	})
});

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

async function statusBody(): Promise<Record<string, unknown>> {
	const result = await send(baseUrl, '/api/v1/app/status', {
		host: apiHost,
		headers: { 'x-app-id': 'secretario', accept: 'application/json' }
	});
	expect(result.status).toBe(200);
	const parsed: unknown = JSON.parse(result.text);
	if (!isRecord(parsed)) throw new Error('el estado debía ser un objeto');
	return parsed;
}

describe('GET /api/v1/app/status: compatibilidad de campos', () => {
	it('conserva los campos de antes con su tipo', async () => {
		const body = await statusBody();

		expect(
			isRecord(body.app) && typeof body.app.id === 'string' && typeof body.app.name === 'string'
		).toBe(true);
		expect(['string', 'object']).toContain(typeof body.minAppVersion);
		expect(['string', 'object']).toContain(typeof body.recommendedAppVersion);
		expect(
			isRecord(body.maintenance) &&
				typeof body.maintenance.active === 'boolean' &&
				typeof body.maintenance.message === 'string'
		).toBe(true);
		expect(isRecord(body.limits) && Number.isInteger(body.limits.maxAudioSeconds)).toBe(true);
		expect(isRecord(body.operations)).toBe(true);
		for (const operation of Object.values(isRecord(body.operations) ? body.operations : {})) {
			expect(isRecord(operation) && Number.isInteger(operation.timeoutMs)).toBe(true);
		}
		for (const name of [
			'register',
			'login',
			'forgotPassword',
			'panel',
			'account',
			'movements',
			'usage',
			'buyCredits',
			'prices',
			'terms',
			'privacy',
			'acceptableUse'
		]) {
			expect(isRecord(body.links) && typeof body.links[name] === 'string').toBe(true);
		}
		expect(typeof body.supportEmail).toBe('string');
		expect(Array.isArray(body.announcements)).toBe(true);
	});

	it('añade schemaVersion, los límites, los campos de cada operación y la tarifa', async () => {
		const body = AdditiveStatus.parse(await statusBody());

		expect(body.schemaVersion).toBe(1);
		expect(body.limits.maxConcurrent).toBeNull();
		expect(Object.keys(body.operations).length).toBeGreaterThan(0);
	});

	it('no revela el modelo ni el proveedor', async () => {
		const result = await send(baseUrl, '/api/v1/app/status', {
			host: apiHost,
			headers: { 'x-app-id': 'secretario', accept: 'application/json' }
		});

		expect(result.text.toLowerCase()).not.toMatch(
			/openrouter|mistral|anthropic|openai|gemini|"model"|provider/
		);
	});
});
