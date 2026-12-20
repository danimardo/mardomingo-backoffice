// Adaptador de OpenAI TTS contra un `fetch` simulado (spec 002; T043). NO prueba al proveedor real.
import { describe, expect, it } from 'vitest';
import type { SynthesizeRequest } from '../speech/synthesizer';
import { createOpenAiTts } from './synthesizer';

const PCM = Uint8Array.from([1, 0, 2, 0, 3, 0, 4, 0]);

const request = (patch: Partial<SynthesizeRequest> = {}): SynthesizeRequest => ({
	model: 'tts-test',
	language: 'es',
	turns: [{ speaker: 'A', text: 'Hola' }],
	voices: { A: 'alloy' },
	speed: null,
	timeoutMs: 1000,
	signal: new AbortController().signal,
	...patch
});

function parseJson(text: string): unknown {
	return JSON.parse(text);
}

function client(respond: () => Response) {
	const sent: { url: string; headers: Headers; body: unknown }[] = [];
	const synth = createOpenAiTts({
		baseUrl: 'https://tts.test/',
		apiKey: 'clave-ficticia',
		fetch: (input, init) => {
			sent.push({
				url: input,
				headers: new Headers(init.headers),
				body: parseJson(typeof init.body === 'string' ? init.body : '{}')
			});
			return Promise.resolve(respond());
		}
	});
	return { synth, sent };
}

describe('createOpenAiTts', () => {
	it('pide pcm con una voz y devuelve los bytes como PCM a 24 kHz', async () => {
		const { synth, sent } = client(() => new Response(PCM));
		const outcome = await synth.synthesize(request());
		expect(outcome).toMatchObject({ status: 'ok', sampleRate: 24000 });
		expect(outcome.status === 'ok' ? Array.from(outcome.pcm) : []).toEqual(Array.from(PCM));
		expect(sent[0]?.url).toBe('https://tts.test/v1/audio/speech');
		expect(sent[0]?.headers.get('authorization')).toBe('Bearer clave-ficticia');
		expect(sent[0]?.body).toEqual({
			model: 'tts-test',
			input: 'Hola',
			voice: 'alloy',
			response_format: 'pcm'
		});
	});

	it('envía la velocidad solo si se pidió', async () => {
		const { synth, sent } = client(() => new Response(PCM));
		await synth.synthesize(request({ speed: 1.25 }));
		expect(sent[0]?.body).toMatchObject({ speed: 1.25 });
	});

	it('más de un turno o sin voz es una petición inválida y no llama al proveedor', async () => {
		const { synth, sent } = client(() => new Response(PCM));
		const two = request({
			turns: [
				{ speaker: 'A', text: 'a' },
				{ speaker: 'A', text: 'b' }
			]
		});
		expect(await synth.synthesize(two)).toMatchObject({ reason: 'invalid' });
		expect(await synth.synthesize(request({ voices: {} }))).toMatchObject({ reason: 'invalid' });
		expect(sent).toHaveLength(0);
	});

	it('un 400 por política de contenido es rejected; otro 400, http', async () => {
		const policy = client(
			() =>
				new Response(JSON.stringify({ error: { code: 'content_policy_violation' } }), {
					status: 400
				})
		);
		expect(await policy.synth.synthesize(request())).toMatchObject({ reason: 'rejected' });
		const other = client(
			() => new Response(JSON.stringify({ error: { code: 'invalid_voice' } }), { status: 400 })
		);
		expect(await other.synth.synthesize(request())).toMatchObject({ reason: 'http' });
	});

	it('clasifica 401/429 como billing y 5xx como http, sin devolver el mensaje del proveedor', async () => {
		const reasonOf = async (status: number) => {
			const { synth } = client(() => new Response('secreto del proveedor', { status }));
			const outcome = await synth.synthesize(request());
			expect(JSON.stringify(outcome)).not.toContain('secreto');
			return outcome.status === 'error' ? outcome.reason : 'ok';
		};
		expect(await reasonOf(401)).toBe('billing');
		expect(await reasonOf(429)).toBe('billing');
		expect(await reasonOf(503)).toBe('http');
	});
});
