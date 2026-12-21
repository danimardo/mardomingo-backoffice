// Validación de la entrada de `/ai/speech` (spec 002, LV-FR-14; T040).
import { describe, expect, it } from 'vitest';
import {
	checkSpeechInput,
	countCharacters,
	type SpeechCapabilities,
	type SpeechInput
} from './speech-input';

const DUO: SpeechCapabilities = {
	maxSpeakers: 2,
	maxTurnsPerRequest: 3,
	maxCharsPerRequest: 20,
	supportsSpeed: false,
	sampleRate: 24000,
	languages: ['es', 'en']
};
const SOLO: SpeechCapabilities = {
	...DUO,
	maxSpeakers: 1,
	maxTurnsPerRequest: 1,
	supportsSpeed: true
};

const body = (patch: Partial<SpeechInput> = {}): SpeechInput => ({
	language: 'es',
	turns: [
		{ speaker: 'A', text: 'Hola' },
		{ speaker: 'B', text: 'Qué tal' }
	],
	voices: { A: 'v01', B: 'v02' },
	...patch
});

describe('checkSpeechInput', () => {
	it('una petición válida devuelve los caracteres y los hablantes', () => {
		expect(checkSpeechInput({ capabilities: DUO, body: body() })).toEqual({
			ok: true,
			characters: 11,
			speakers: ['A', 'B']
		});
	});

	it('cuenta puntos de código, no unidades UTF-16', () => {
		expect(countCharacters('a😀é')).toBe(3);
	});

	it('idioma no admitido → VALIDATION_ERROR en language', () => {
		expect(checkSpeechInput({ capabilities: DUO, body: body({ language: 'ja' }) })).toEqual({
			ok: false,
			code: 'VALIDATION_ERROR',
			details: { field: 'language' }
		});
	});

	it('sin turnos → VALIDATION_ERROR en turns', () => {
		expect(checkSpeechInput({ capabilities: DUO, body: body({ turns: [] }) })).toEqual({
			ok: false,
			code: 'VALIDATION_ERROR',
			details: { field: 'turns' }
		});
	});

	it('texto en blanco → VALIDATION_ERROR en turns', () => {
		const result = checkSpeechInput({
			capabilities: DUO,
			body: body({ turns: [{ speaker: 'A', text: '   ' }], voices: { A: 'v01' } })
		});
		expect(result).toMatchObject({
			ok: false,
			code: 'VALIDATION_ERROR',
			details: { field: 'turns' }
		});
	});

	it('demasiados turnos → PAYLOAD_TOO_LARGE con maxTurns', () => {
		const turns = Array.from({ length: 4 }, () => ({ speaker: 'A' as const, text: 'x' }));
		expect(
			checkSpeechInput({ capabilities: DUO, body: body({ turns, voices: { A: 'v01' } }) })
		).toEqual({
			ok: false,
			code: 'PAYLOAD_TOO_LARGE',
			details: { maxTurns: 3 }
		});
	});

	it('más hablantes de los admitidos → PAYLOAD_TOO_LARGE con maxSpeakers', () => {
		expect(
			checkSpeechInput({
				capabilities: { ...SOLO, maxTurnsPerRequest: 5 },
				body: body()
			})
		).toEqual({ ok: false, code: 'PAYLOAD_TOO_LARGE', details: { maxSpeakers: 1 } });
	});

	it('más caracteres de los admitidos → PAYLOAD_TOO_LARGE con maxChars', () => {
		const turns = [{ speaker: 'A' as const, text: 'x'.repeat(21) }];
		expect(
			checkSpeechInput({ capabilities: DUO, body: body({ turns, voices: { A: 'v01' } }) })
		).toEqual({
			ok: false,
			code: 'PAYLOAD_TOO_LARGE',
			details: { maxChars: 20 }
		});
	});

	it('falta la voz de un hablante, o sobra la de uno ausente → VALIDATION_ERROR en voices.X', () => {
		expect(
			checkSpeechInput({ capabilities: DUO, body: body({ voices: { A: 'v01' } }) })
		).toMatchObject({
			ok: false,
			details: { field: 'voices.B' }
		});
		const solo = [{ speaker: 'A' as const, text: 'Hola' }];
		expect(
			checkSpeechInput({
				capabilities: DUO,
				body: body({ turns: solo, voices: { A: 'v01', B: 'v02' } })
			})
		).toMatchObject({ ok: false, details: { field: 'voices.B' } });
	});

	it('la velocidad solo se admite si la operación la soporta y dentro de 0,5–2,0', () => {
		expect(checkSpeechInput({ capabilities: DUO, body: body({ speed: 1 }) })).toMatchObject({
			ok: false,
			details: { field: 'speed' }
		});
		const solo = [{ speaker: 'A' as const, text: 'Hola' }];
		const only = { turns: solo, voices: { A: 'v01' } };
		expect(checkSpeechInput({ capabilities: SOLO, body: body({ ...only, speed: 1.5 }) }).ok).toBe(
			true
		);
		expect(
			checkSpeechInput({ capabilities: SOLO, body: body({ ...only, speed: 2.5 }) })
		).toMatchObject({
			ok: false,
			details: { field: 'speed' }
		});
		expect(
			checkSpeechInput({ capabilities: SOLO, body: body({ ...only, speed: 0.4 }) })
		).toMatchObject({
			ok: false,
			details: { field: 'speed' }
		});
	});
});
