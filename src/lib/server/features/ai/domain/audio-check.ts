// Comprobación del audio de `/ai/speech` antes de cobrarlo (spec 002, LV-FR-15; T042). Puro: sin I/O. El formato de salida es
// PCM de 16 bits con signo, little-endian, mono, a 24 kHz. Un audio vacío, ilegible, de duración inverosímil para el texto o
// silencioso no se cobra: el servicio devuelve `PROVIDER_ERROR` sin cobro y la persona no paga por audio inservible.

export const SAMPLE_RATE = 24_000;
export const BYTES_PER_SAMPLE = 2;
/** Duración plausible para N caracteres: de `N / 40` a `N / 3 + 3` segundos (voz humana, de muy rápida a muy lenta). */
export const MIN_SECONDS_PER_CHAR = 1 / 40;
export const MAX_SECONDS_PER_CHAR = 1 / 3;
export const MAX_SECONDS_SLACK = 3;
/** RMS por debajo del cual se considera silencio: ≈ −60 dBFS en 16 bits. La voz normal está por encima de 500. */
export const SILENCE_RMS_THRESHOLD = 30;

export type AudioCheck =
	| { readonly ok: true; readonly durationMs: number }
	| { readonly ok: false; readonly reason: 'empty' | 'malformed' | 'duration' | 'silent' };

/** Energía eficaz (RMS) de muestras s16le. */
export function rmsOf(pcm: Uint8Array): number {
	const samples = Math.floor(pcm.length / BYTES_PER_SAMPLE);
	if (samples === 0) return 0;
	const view = new DataView(pcm.buffer, pcm.byteOffset, samples * BYTES_PER_SAMPLE);
	let sum = 0;
	for (let i = 0; i < samples; i += 1) {
		const sample = view.getInt16(i * BYTES_PER_SAMPLE, true);
		sum += sample * sample;
	}
	return Math.sqrt(sum / samples);
}

export function checkSpeechAudio(input: {
	readonly pcm: Uint8Array;
	readonly characters: number;
	/** Con velocidad ≠ 1 la duración esperada cambia: se acepta el rango ampliado por este factor (por defecto 1). */
	readonly speed?: number;
}): AudioCheck {
	const { pcm, characters } = input;
	if (pcm.length === 0) return { ok: false, reason: 'empty' };
	if (pcm.length % BYTES_PER_SAMPLE !== 0) return { ok: false, reason: 'malformed' };

	const seconds = pcm.length / BYTES_PER_SAMPLE / SAMPLE_RATE;
	const speed = input.speed ?? 1;
	const min = (characters * MIN_SECONDS_PER_CHAR) / Math.max(speed, 1);
	const max = (characters * MAX_SECONDS_PER_CHAR + MAX_SECONDS_SLACK) / Math.min(speed, 1);
	if (seconds < min || seconds > max) return { ok: false, reason: 'duration' };

	if (rmsOf(pcm) < SILENCE_RMS_THRESHOLD) return { ok: false, reason: 'silent' };
	return { ok: true, durationMs: Math.round(seconds * 1000) };
}
