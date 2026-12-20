// Simulador de síntesis de voz (spec 002; T043, T046).
import { describe, expect, it } from 'vitest';
import { checkSpeechAudio } from '../../features/ai/domain/audio-check';
import { createFakeSynthesizer, tonePcm } from './fake';
import type { SynthesizeRequest } from './synthesizer';

const request = (text: string, signal = new AbortController().signal): SynthesizeRequest => ({
	model: 'm',
	language: 'es',
	turns: [{ speaker: 'A', text }],
	voices: { A: 'Kore' },
	speed: null,
	timeoutMs: 1000,
	signal
});

describe('simulador de voz', () => {
	it('por defecto devuelve PCM que supera la validación de audio', async () => {
		const text = 'Hola, esto es una prueba de voz simulada.';
		const outcome = await createFakeSynthesizer().synthesize(request(text));
		expect(outcome.status).toBe('ok');
		if (outcome.status !== 'ok') return;
		expect(checkSpeechAudio({ pcm: outcome.pcm, characters: text.length }).ok).toBe(true);
	});

	it('los marcadores fuerzan cada fallo', async () => {
		const fake = createFakeSynthesizer();
		const reason = async (marker: string) => {
			const outcome = await fake.synthesize(request(`[[fail:${marker}]] texto largo de prueba`));
			return outcome.status === 'error' ? outcome.reason : 'ok';
		};
		expect(await reason('provider')).toBe('http');
		expect(await reason('timeout')).toBe('timeout');
		expect(await reason('rejected')).toBe('rejected');
		expect(await reason('billing')).toBe('billing');
		const empty = await fake.synthesize(request('[[fail:empty]] x'));
		expect(empty).toMatchObject({ status: 'ok' });
		expect(empty.status === 'ok' ? empty.pcm.length : -1).toBe(0);
		const silent = await fake.synthesize(request('[[fail:silent]] texto largo de prueba'));
		expect(
			silent.status === 'ok' ? checkSpeechAudio({ pcm: silent.pcm, characters: 38 }) : { ok: true }
		).toEqual({ ok: false, reason: 'silent' });
	});

	it('answerNext fija el resultado de la siguiente llamada y holdNext la retiene hasta abortar', async () => {
		const fake = createFakeSynthesizer();
		fake.answerNext({ status: 'ok', pcm: tonePcm(1), sampleRate: 24000 });
		expect((await fake.synthesize(request('uno'))).status).toBe('ok');

		const controller = new AbortController();
		fake.holdNext();
		const pending = fake.synthesize(request('dos', controller.signal));
		controller.abort();
		expect(await pending).toMatchObject({ status: 'error', reason: 'aborted' });
	});
});
