// Adaptador de Gemini TTS (spec 002, ADR 0012; T043). NO VERIFICADO CON EL PROVEEDOR REAL: está escrito contra la
// documentación vigente (REST `models/{modelo}:generateContent` con `responseModalities: ["AUDIO"]` y
// `speechConfig`), pero no se ha probado sin clave. Lo comprueba el propietario con `scripts/verify-speech-providers.mjs`.
//
// Una voz → `voiceConfig.prebuiltVoiceConfig`; dos voces → `multiSpeakerVoiceConfig` con los hablantes `A` y `B`, y el
// diálogo como líneas «A: …» / «B: …» en el texto. La respuesta trae el audio en `inlineData` (base64): PCM crudo
// (`audio/L16;codec=pcm;rate=24000`) o WAV con cabecera, según la versión del modelo; ambos se normalizan a PCM s16le.
// La clave va en la cabecera `x-goog-api-key`, nunca en la URL. Un error no lleva el mensaje del proveedor ni el texto.
import { z } from 'zod';
import {
	classifyFetchError,
	type SpeechFetch,
	type SpeechSynthesizer,
	type SynthesizeOutcome,
	type SynthesizeRequest
} from '../speech/synthesizer';
import { pcmOfWav } from '../speech/wav';

export interface GeminiTtsConfig {
	readonly baseUrl: string;
	readonly apiKey: string;
	readonly fetch?: SpeechFetch;
}

export const GEMINI_ENDPOINT = 'https://generativelanguage.googleapis.com';

const Body = z.object({
	candidates: z
		.array(
			z.object({
				finishReason: z.string().nullish(),
				content: z
					.object({
						parts: z
							.array(
								z.object({
									inlineData: z
										.object({ mimeType: z.string().nullish(), data: z.string() })
										.nullish()
								})
							)
							.nullish()
					})
					.nullish()
			})
		)
		.nullish(),
	promptFeedback: z.object({ blockReason: z.string().nullish() }).nullish()
});

const BLOCKED_FINISH: readonly string[] = Object.freeze([
	'SAFETY',
	'PROHIBITED_CONTENT',
	'BLOCKLIST',
	'SPII',
	'IMAGE_SAFETY'
]);

function bodyOf(request: SynthesizeRequest): Record<string, unknown> {
	const speakers = (['A', 'B'] as const).filter((speaker) =>
		request.turns.some((turn) => turn.speaker === speaker)
	);
	const voiceOf = (speaker: 'A' | 'B'): { prebuiltVoiceConfig: { voiceName: string } } => ({
		prebuiltVoiceConfig: { voiceName: request.voices[speaker] ?? '' }
	});
	const speechConfig =
		speakers.length >= 2
			? {
					multiSpeakerVoiceConfig: {
						speakerVoiceConfigs: speakers.map((speaker) => ({
							speaker,
							voiceConfig: voiceOf(speaker)
						}))
					}
				}
			: { voiceConfig: voiceOf(speakers[0] ?? 'A') };
	const text =
		speakers.length >= 2
			? request.turns.map((turn) => `${turn.speaker}: ${turn.text}`).join('\n')
			: request.turns.map((turn) => turn.text).join('\n');
	return {
		contents: [{ role: 'user', parts: [{ text }] }],
		generationConfig: { responseModalities: ['AUDIO'], speechConfig }
	};
}

function rateOf(mimeType: string | null | undefined): number | null {
	const match = /rate=(\d+)/i.exec(mimeType ?? '');
	return match?.[1] === undefined ? null : Number(match[1]);
}

/** El modelo tal como lo nombra Google: el panel puede tenerlo con el prefijo `google/` de OpenRouter, que aquí no existe. */
function googleModelOf(model: string): string {
	return model.replace(/^google\//, '');
}

export function createGeminiTts(config: GeminiTtsConfig): SpeechSynthesizer {
	const doFetch: SpeechFetch = config.fetch ?? ((input, init) => fetch(input, init));
	const base = config.baseUrl.replace(/\/$/, '');

	return {
		async synthesize(request: SynthesizeRequest): Promise<SynthesizeOutcome> {
			let response: Response;
			try {
				response = await doFetch(
					`${base}/v1beta/models/${encodeURIComponent(googleModelOf(request.model))}:generateContent`,
					{
						method: 'POST',
						headers: { 'content-type': 'application/json', 'x-goog-api-key': config.apiKey },
						body: JSON.stringify(bodyOf(request)),
						signal: AbortSignal.any([request.signal, AbortSignal.timeout(request.timeoutMs)])
					}
				);
			} catch (error) {
				return {
					status: 'error',
					reason: classifyFetchError(error, request.signal),
					httpStatus: null
				};
			}

			if (response.status === 401 || response.status === 403 || response.status === 429) {
				return { status: 'error', reason: 'billing', httpStatus: response.status };
			}
			if (!response.ok) return { status: 'error', reason: 'http', httpStatus: response.status };

			let parsed: z.infer<typeof Body>;
			try {
				parsed = Body.parse(await response.json());
			} catch {
				return { status: 'error', reason: 'invalid', httpStatus: response.status };
			}
			if (parsed.promptFeedback?.blockReason != null) {
				return { status: 'error', reason: 'rejected', httpStatus: response.status };
			}
			const candidate = parsed.candidates?.[0];
			if (candidate?.finishReason != null && BLOCKED_FINISH.includes(candidate.finishReason)) {
				return { status: 'error', reason: 'rejected', httpStatus: response.status };
			}
			const inline = candidate?.content?.parts?.find((part) => part.inlineData != null)?.inlineData;
			if (inline == null || inline.data === '') {
				return { status: 'error', reason: 'invalid', httpStatus: response.status };
			}

			const bytes = Uint8Array.from(Buffer.from(inline.data, 'base64'));
			const mime = inline.mimeType ?? '';
			if (/wav|wave/i.test(mime) || (bytes[0] === 0x52 && bytes[1] === 0x49)) {
				const wav = pcmOfWav(bytes);
				if (wav === null)
					return { status: 'error', reason: 'invalid', httpStatus: response.status };
				return { status: 'ok', pcm: wav.pcm, sampleRate: wav.sampleRate };
			}
			return { status: 'ok', pcm: bytes, sampleRate: rateOf(mime) ?? 24_000 };
		}
	};
}
