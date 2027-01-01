// Adaptador de Gemini TTS contra un `fetch` simulado (spec 002; T043). Valida la forma de la petición y el análisis de la
// respuesta según la documentación; NO prueba al proveedor real.
import { describe, expect, it } from 'vitest';
import { wavOfPcm } from '../speech/wav';
import type { SynthesizeRequest } from '../speech/synthesizer';
import { createGeminiTts } from './synthesizer';

const PCM = Uint8Array.from([1, 0, 2, 0, 3, 0, 4, 0]);
const b64 = (bytes: Uint8Array): string => Buffer.from(bytes).toString('base64');
const okBody = (data: string, mimeType: string) =>
	JSON.stringify({
		candidates: [{ content: { parts: [{ inlineData: { mimeType, data } }] } }]
	});

const request = (
	turns: SynthesizeRequest['turns'],
	voices: SynthesizeRequest['voices']
): SynthesizeRequest => ({
	model: 'gemini-tts-test',
	language: 'es',
	turns,
	voices,
	speed: null,
	timeoutMs: 1000,
	signal: new AbortController().signal
});

function parseJson(text: string): unknown {
	return JSON.parse(text);
}

function client(respond: () => Response) {
	const sent: { url: string; headers: Headers; body: unknown }[] = [];
	const synth = createGeminiTts({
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

describe('createGeminiTts', () => {
	it('una voz: voiceConfig, la clave en cabecera y PCM crudo a 24 kHz', async () => {
		const { synth, sent } = client(
			() => new Response(okBody(b64(PCM), 'audio/L16;codec=pcm;rate=24000'))
		);
		const outcome = await synth.synthesize(
			request([{ speaker: 'A', text: 'Hola' }], { A: 'Kore' })
		);
		expect(outcome).toMatchObject({ status: 'ok', sampleRate: 24000 });
		expect(outcome.status === 'ok' ? Array.from(outcome.pcm) : []).toEqual(Array.from(PCM));
		expect(sent[0]?.url).toBe('https://tts.test/v1beta/models/gemini-tts-test:generateContent');
		expect(sent[0]?.url).not.toContain('clave');
		expect(sent[0]?.headers.get('x-goog-api-key')).toBe('clave-ficticia');
		expect(sent[0]?.body).toMatchObject({
			generationConfig: {
				responseModalities: ['AUDIO'],
				speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } } }
			}
		});
	});

	it('acepta el modelo con el prefijo `google/` de OpenRouter y llama a Google sin él', async () => {
		const { synth, sent } = client(() => new Response(okBody(b64(PCM), 'audio/L16;rate=24000')));
		await synth.synthesize({
			...request([{ speaker: 'A', text: 'Hola' }], { A: 'Kore' }),
			model: 'google/gemini-tts-test'
		});
		expect(sent[0]?.url).toBe('https://tts.test/v1beta/models/gemini-tts-test:generateContent');
	});

	it('dos voces: multiSpeakerVoiceConfig y el diálogo con «A:» y «B:»', async () => {
		const { synth, sent } = client(() => new Response(okBody(b64(PCM), 'audio/L16;rate=24000')));
		await synth.synthesize(
			request(
				[
					{ speaker: 'A', text: 'Hola' },
					{ speaker: 'B', text: 'Qué tal' }
				],
				{ A: 'Kore', B: 'Puck' }
			)
		);
		expect(sent[0]?.body).toMatchObject({
			contents: [{ parts: [{ text: 'A: Hola\nB: Qué tal' }] }],
			generationConfig: {
				speechConfig: {
					multiSpeakerVoiceConfig: {
						speakerVoiceConfigs: [
							{ speaker: 'A', voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } } },
							{ speaker: 'B', voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Puck' } } }
						]
					}
				}
			}
		});
	});

	it('si devuelve WAV con cabecera, entrega el PCM sin ella', async () => {
		const { synth } = client(() => new Response(okBody(b64(wavOfPcm(PCM, 24000)), 'audio/wav')));
		const outcome = await synth.synthesize(request([{ speaker: 'A', text: 'x' }], { A: 'Kore' }));
		expect(outcome.status === 'ok' ? Array.from(outcome.pcm) : []).toEqual(Array.from(PCM));
	});

	it('moderación (promptFeedback o finishReason de seguridad) → rejected', async () => {
		const blocked = client(
			() => new Response(JSON.stringify({ promptFeedback: { blockReason: 'SAFETY' } }))
		);
		expect(
			await blocked.synth.synthesize(request([{ speaker: 'A', text: 'x' }], { A: 'Kore' }))
		).toMatchObject({ status: 'error', reason: 'rejected' });
		const finish = client(
			() => new Response(JSON.stringify({ candidates: [{ finishReason: 'SAFETY' }] }))
		);
		expect(
			await finish.synth.synthesize(request([{ speaker: 'A', text: 'x' }], { A: 'Kore' }))
		).toMatchObject({ status: 'error', reason: 'rejected' });
	});

	it('clasifica los errores HTTP sin devolver el mensaje del proveedor', async () => {
		const reasonOf = async (status: number) => {
			const { synth } = client(() => new Response('secreto del proveedor', { status }));
			const outcome = await synth.synthesize(request([{ speaker: 'A', text: 'x' }], { A: 'Kore' }));
			expect(JSON.stringify(outcome)).not.toContain('secreto');
			return outcome.status === 'error' ? outcome.reason : 'ok';
		};
		expect(await reasonOf(429)).toBe('billing');
		expect(await reasonOf(403)).toBe('billing');
		expect(await reasonOf(500)).toBe('http');
	});

	it('una respuesta sin audio o ilegible es inválida; un fallo de red es unavailable', async () => {
		const none = client(
			() => new Response(JSON.stringify({ candidates: [{ content: { parts: [] } }] }))
		);
		expect(
			await none.synth.synthesize(request([{ speaker: 'A', text: 'x' }], { A: 'Kore' }))
		).toMatchObject({
			reason: 'invalid'
		});
		const broken = createGeminiTts({
			baseUrl: 'https://tts.test',
			apiKey: 'k',
			fetch: () => Promise.reject(new TypeError('red caída'))
		});
		expect(
			await broken.synthesize(request([{ speaker: 'A', text: 'x' }], { A: 'Kore' }))
		).toMatchObject({
			reason: 'unavailable'
		});
	});
});
