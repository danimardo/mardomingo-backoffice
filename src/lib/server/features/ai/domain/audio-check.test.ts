// Comprobación del audio de voz (spec 002, T042): vacío, mal formado, duración inverosímil y silencio no se cobran.
import { describe, expect, it } from 'vitest';
import { checkSpeechAudio, rmsOf, SAMPLE_RATE } from './audio-check';

function tone(seconds: number, amplitude: number): Uint8Array {
	const samples = Math.round(seconds * SAMPLE_RATE);
	const bytes = new Uint8Array(samples * 2);
	const view = new DataView(bytes.buffer);
	for (let i = 0; i < samples; i += 1) {
		view.setInt16(
			i * 2,
			Math.round(Math.sin((2 * Math.PI * 220 * i) / SAMPLE_RATE) * amplitude),
			true
		);
	}
	return bytes;
}

describe('checkSpeechAudio', () => {
	it('acepta PCM válido de duración plausible y devuelve su duración', () => {
		// 150 caracteres → entre 3,75 s y 53 s.
		expect(checkSpeechAudio({ pcm: tone(10, 8000), characters: 150 })).toEqual({
			ok: true,
			durationMs: 10_000
		});
	});

	it('rechaza el audio vacío', () => {
		expect(checkSpeechAudio({ pcm: new Uint8Array(0), characters: 100 })).toEqual({
			ok: false,
			reason: 'empty'
		});
	});

	it('rechaza un número impar de bytes (no es s16le)', () => {
		expect(checkSpeechAudio({ pcm: new Uint8Array(1001), characters: 100 })).toEqual({
			ok: false,
			reason: 'malformed'
		});
	});

	it('rechaza una duración fuera de caracteres/40 … caracteres/3 + 3', () => {
		expect(checkSpeechAudio({ pcm: tone(0.5, 8000), characters: 400 })).toEqual({
			ok: false,
			reason: 'duration'
		});
		expect(checkSpeechAudio({ pcm: tone(60, 8000), characters: 30 })).toEqual({
			ok: false,
			reason: 'duration'
		});
	});

	it('rechaza el silencio, aunque la duración sea correcta', () => {
		expect(checkSpeechAudio({ pcm: tone(10, 0), characters: 150 })).toEqual({
			ok: false,
			reason: 'silent'
		});
		expect(checkSpeechAudio({ pcm: tone(10, 5), characters: 150 })).toEqual({
			ok: false,
			reason: 'silent'
		});
	});

	it('con velocidad ≠ 1 amplía el rango de duración', () => {
		// 400 caracteres a velocidad 2: mínimo 5 s; 4 s es inverosímil a 1× pero a 2× el mínimo baja a 5 s → sigue fuera.
		expect(checkSpeechAudio({ pcm: tone(4, 8000), characters: 400, speed: 2 }).ok).toBe(false);
		expect(checkSpeechAudio({ pcm: tone(6, 8000), characters: 400, speed: 2 }).ok).toBe(true);
	});

	it('rmsOf mide la energía eficaz de una onda', () => {
		expect(Math.round(rmsOf(tone(1, 8000)))).toBeGreaterThan(5000);
		expect(rmsOf(new Uint8Array(0))).toBe(0);
	});
});
