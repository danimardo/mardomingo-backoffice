// `POST /api/v1/ai/speech` contra el build y el simulador de síntesis (spec 002, fase 3; T044, T045; LV-FR-14 a LV-FR-18).
// Cuenta propia (`httpSpeechToken`): el cobro no mueve el saldo de las demás pruebas. El servidor corre con `APP_ENV=test` y sin
// claves de voz, así que la síntesis la hace el simulador (nunca un proveedor real).
import { describe, expect, inject, it } from 'vitest';
import { send } from './client';

const baseUrl = inject('httpBaseUrl');
const token = inject('httpSpeechToken');

const headers = {
	'content-type': 'application/json',
	accept: 'application/json',
	'x-app-id': 'secretario',
	'x-app-version': '4.0.0',
	authorization: `Bearer ${token}`
};

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null;
}

function parse(text: string): Record<string, unknown> {
	const parsed: unknown = JSON.parse(text);
	return isRecord(parsed) ? parsed : {};
}

function errorOf(text: string): { code: unknown; details: Record<string, unknown> } {
	const error = parse(text).error;
	if (!isRecord(error)) throw new Error('sin error en formato 7.1');
	return { code: error.code, details: isRecord(error.details) ? error.details : {} };
}

const body = (overrides: Record<string, unknown> = {}) =>
	JSON.stringify({
		operation: 'speech_http',
		language: 'es',
		turns: [
			{ speaker: 'A', text: 'Hola, bienvenidos al programa.' },
			{ speaker: 'B', text: 'Gracias por invitarme.' }
		],
		voices: { A: 'v01', B: 'v02' },
		...overrides
	});

async function post(payload: string, extra: Record<string, string> = {}) {
	return send(baseUrl, '/api/v1/ai/speech', {
		method: 'POST',
		headers: { ...headers, ...extra },
		body: payload
	});
}

describe('POST /api/v1/ai/speech', () => {
	it('sin sesión devuelve 401', async () => {
		const result = await send(baseUrl, '/api/v1/ai/speech', {
			method: 'POST',
			headers: {
				'content-type': 'application/json',
				accept: 'application/json',
				'x-app-id': 'secretario'
			},
			body: body()
		});
		expect(result.status).toBe(401);
		expect(errorOf(result.text).code).toBe('UNAUTHENTICATED');
	});

	it('sintetiza el diálogo: audio PCM en base64, caracteres, cobro y saldo, sin modelo ni proveedor', async () => {
		const result = await post(body());

		expect(result.status).toBe(200);
		expect(result.headers['cache-control']).toBe('no-store');
		const json = parse(result.text);
		expect(json).toMatchObject({
			format: 'pcm_s16le_24000_mono',
			characters: 'Hola, bienvenidos al programa.Gracias por invitarme.'.length
		});
		const audio = Buffer.from(String(json.audio), 'base64');
		expect(audio.length).toBeGreaterThan(0);
		expect(audio.length % 2).toBe(0);
		expect(Number(json.chargedMicro)).toBeGreaterThan(0);
		expect(isRecord(json.balance) ? json.balance.totalMicro : null).toBeLessThan(1_000_000_000);
		const text = result.text.toLowerCase();
		for (const word of ['gemini', 'openai', 'zephyr', 'tts-test']) expect(text).not.toContain(word);
	});

	it('una voz inexistente responde 422 VOICE_UNAVAILABLE', async () => {
		const result = await post(body({ voices: { A: 'v99', B: 'v02' } }));
		expect(result.status).toBe(422);
		expect(errorOf(result.text).code).toBe('VOICE_UNAVAILABLE');
	});

	it('un campo desconocido, un idioma no admitido o un hablante sin voz responden 400', async () => {
		for (const payload of [
			body({ extra: 1 }),
			body({ language: 'fr' }),
			body({ voices: { A: 'v01' } }),
			body({ turns: [] })
		]) {
			const result = await post(payload);
			expect(result.status).toBe(400);
			expect(errorOf(result.text).code).toBe('VALIDATION_ERROR');
		}
	});

	it('más caracteres de los admitidos responde 413 con details.maxChars', async () => {
		const result = await post(
			body({ turns: [{ speaker: 'A', text: 'x'.repeat(401) }], voices: { A: 'v01' } })
		);
		expect(result.status).toBe(413);
		expect(errorOf(result.text)).toMatchObject({
			code: 'PAYLOAD_TOO_LARGE',
			details: { maxChars: 400 }
		});
	});

	it('un fallo del proveedor es un 502 sin cobro y la moderación no es reintentable', async () => {
		const failed = await post(
			body({
				turns: [{ speaker: 'A', text: '[[fail:provider]] Hola a todos.' }],
				voices: { A: 'v01' }
			})
		);
		expect(failed.status).toBe(502);
		expect(errorOf(failed.text).code).toBe('PROVIDER_ERROR');

		const rejected = await post(
			body({
				turns: [{ speaker: 'A', text: '[[fail:rejected]] Hola a todos.' }],
				voices: { A: 'v01' }
			})
		);
		expect(rejected.status).toBe(502);
		expect(errorOf(rejected.text)).toMatchObject({
			code: 'PROVIDER_ERROR',
			details: { retryable: false }
		});
	});

	it('el método GET no está permitido', async () => {
		const result = await send(baseUrl, '/api/v1/ai/speech', {
			method: 'GET',
			headers
		});
		expect(result.status).toBe(405);
	});
});
