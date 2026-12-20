// Puerto de síntesis de voz (spec 002, ADR 0012; T043). El servicio de `ai` depende de `SpeechSynthesizer`, no de `fetch`.
// Salida: PCM de 16 bits con signo, little-endian, mono, a 24 kHz. Un error nunca lleva el mensaje del proveedor ni el texto.

export type SpeakerLabel = 'A' | 'B';

export interface SynthesizeRequest {
	/** Modelo de voz del proveedor, tal como lo configura la operación. */
	readonly model: string;
	readonly language: string;
	readonly turns: readonly { readonly speaker: SpeakerLabel; readonly text: string }[];
	/** Identificador de voz DEL PROVEEDOR por hablante (nunca el identificador propio del catálogo). */
	readonly voices: Readonly<Partial<Record<SpeakerLabel, string>>>;
	/** `null` si el cliente no pidió velocidad. */
	readonly speed: number | null;
	readonly timeoutMs: number;
	/** Señal de la petición: si el cliente se va, la llamada se aborta. */
	readonly signal: AbortSignal;
}

export type SynthesizeFailure =
	| 'billing'
	| 'timeout'
	| 'aborted'
	| 'unavailable'
	| 'http'
	| 'invalid'
	/** El proveedor rechazó el contenido por moderación: no se reintenta y no se cobra. */
	| 'rejected';

export type SynthesizeOutcome =
	| { readonly status: 'ok'; readonly pcm: Uint8Array; readonly sampleRate: number }
	| {
			readonly status: 'error';
			readonly reason: SynthesizeFailure;
			readonly httpStatus: number | null;
	  };

export interface SpeechSynthesizer {
	synthesize(request: SynthesizeRequest): Promise<SynthesizeOutcome>;
}

export type SpeechFetch = (input: string, init: RequestInit) => Promise<Response>;

/** Los dos proveedores de voz; `null` si no hay clave (la operación que lo use falla como no configurada). */
export interface SpeechSynthesizers {
	readonly gemini: SpeechSynthesizer | null;
	readonly openai: SpeechSynthesizer | null;
}

export function classifyFetchError(
	error: unknown,
	signal: AbortSignal
): 'timeout' | 'aborted' | 'unavailable' {
	if (signal.aborted) return 'aborted';
	if (error instanceof Error && error.name === 'TimeoutError') return 'timeout';
	return 'unavailable';
}
