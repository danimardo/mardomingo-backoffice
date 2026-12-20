// Lector de WAV del audio de voz (spec 002; T043).
import { describe, expect, it } from 'vitest';
import { pcmOfWav, wavOfPcm } from './wav';

const PCM = Uint8Array.from([1, 0, 2, 0, 3, 0, 4, 0]);

describe('pcmOfWav', () => {
	it('extrae el PCM y la frecuencia de un WAV s16le mono', () => {
		const result = pcmOfWav(wavOfPcm(PCM, 24000));
		expect(result?.sampleRate).toBe(24000);
		expect(Array.from(result?.pcm ?? [])).toEqual(Array.from(PCM));
	});

	it('devuelve null si no es RIFF/WAVE, es estéreo o no es de 16 bits', () => {
		expect(pcmOfWav(PCM)).toBeNull();
		const stereo = wavOfPcm(PCM, 24000);
		new DataView(stereo.buffer).setUint16(22, 2, true);
		expect(pcmOfWav(stereo)).toBeNull();
		const bits8 = wavOfPcm(PCM, 24000);
		new DataView(bits8.buffer).setUint16(34, 8, true);
		expect(pcmOfWav(bits8)).toBeNull();
	});

	it('acota el tamaño declarado a lo recibido (respuesta cortada)', () => {
		const wav = wavOfPcm(PCM, 24000);
		new DataView(wav.buffer).setUint32(40, 9999, true);
		expect(pcmOfWav(wav)?.pcm.length).toBe(PCM.length);
	});
});
