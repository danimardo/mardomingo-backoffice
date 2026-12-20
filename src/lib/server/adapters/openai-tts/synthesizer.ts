// Adaptador de OpenAI TTS (spec 002, ADR 0012; T043). NO VERIFICADO CON EL PROVEEDOR REAL: escrito contra la referencia
// vigente de `POST /v1/audio/speech` con `response_format: "pcm"` (24 kHz, 16 bits, mono, sin cabecera). Una voz y un turno por
// petición (hasta 4 096 caracteres en el proveedor). Lo comprueba el propietario con `scripts/verify-speech-providers.mjs`.
//
// AVISO: a fecha de esta spec OpenAI marca `tts-1`, `tts-1-hd` y `gpt-4o-mini-tts` como obsoletos, con apagado previsto el
// 2027-01-06. El modelo es configuración de la operación, no está fijado aquí. OpenAI no ofrece un indicador de «sin
// retención» por petición: la no retención y el no entrenamiento dependen de las condiciones de la cuenta de pago (sin
// verificar; ver `docs/operaciones/privacidad-ia.md`). Un error no lleva el mensaje del proveedor ni el texto.
import { z } from 'zod';
import {
	classifyFetchError,
	type SpeechFetch,
	type SpeechSynthesizer,
	type SynthesizeOutcome,
	type SynthesizeRequest
} from '../speech/synthesizer';

export interface OpenAiTtsConfig {
	readonly baseUrl: string;
	readonly apiKey: string;
	readonly fetch?: SpeechFetch;
}

export const OPENAI_ENDPOINT = 'https://api.openai.com';

const ErrorBody = z.object({ error: z.object({ code: z.string().nullish() }).nullish() });

/** ¿El 400 es un rechazo por política de contenido? Se mira solo el código, nunca se devuelve el mensaje. */
async function isContentPolicyError(response: Response): Promise<boolean> {
	try {
		const body = ErrorBody.safeParse(await response.json());
		return (
			body.success && /content_policy|content_filter|moderation/i.test(body.data.error?.code ?? '')
		);
	} catch {
		return false;
	}
}

export function createOpenAiTts(config: OpenAiTtsConfig): SpeechSynthesizer {
	const doFetch: SpeechFetch = config.fetch ?? ((input, init) => fetch(input, init));
	const base = config.baseUrl.replace(/\/$/, '');

	return {
		async synthesize(request: SynthesizeRequest): Promise<SynthesizeOutcome> {
			const turn = request.turns[0];
			const voice = turn === undefined ? undefined : request.voices[turn.speaker];
			if (request.turns.length !== 1 || turn === undefined || voice === undefined) {
				return { status: 'error', reason: 'invalid', httpStatus: null };
			}
			let response: Response;
			try {
				response = await doFetch(`${base}/v1/audio/speech`, {
					method: 'POST',
					headers: {
						'content-type': 'application/json',
						authorization: `Bearer ${config.apiKey}`
					},
					body: JSON.stringify({
						model: request.model,
						input: turn.text,
						voice,
						response_format: 'pcm',
						...(request.speed === null ? {} : { speed: request.speed })
					}),
					signal: AbortSignal.any([request.signal, AbortSignal.timeout(request.timeoutMs)])
				});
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
			if (response.status === 400) {
				// Una petición rechazada por la política de contenido es moderación; el resto de 400, una entrada inválida.
				return {
					status: 'error',
					reason: (await isContentPolicyError(response)) ? 'rejected' : 'http',
					httpStatus: 400
				};
			}
			if (!response.ok) return { status: 'error', reason: 'http', httpStatus: response.status };

			let bytes: Uint8Array;
			try {
				bytes = new Uint8Array(await response.arrayBuffer());
			} catch {
				return { status: 'error', reason: 'invalid', httpStatus: response.status };
			}
			return { status: 'ok', pcm: bytes, sampleRate: 24_000 };
		}
	};
}
