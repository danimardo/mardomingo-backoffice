import { describe, expect, it } from 'vitest';
import { acceptsModelChange, MODEL_MAX_LENGTH, operationModelOf } from './operation-model';

const of = (
	kind: 'chat' | 'transcription' | 'image' | 'speech',
	model: string,
	fallbackModels: readonly string[] = []
) => operationModelOf({ kind, model, fallbackModels });

describe('modelo de una operación [BE-FR-77]', () => {
	it.each(['chat', 'image'] as const)('en %s conserva el nombre de OpenRouter tal cual', (kind) => {
		expect(of(kind, '  google/gemini-3.8-flash ')).toEqual({
			ok: true,
			model: 'google/gemini-3.8-flash'
		});
	});

	it.each([
		['gemini-3.8-flash-lite-tts', 'gemini-3.8-flash-lite-tts'],
		['google/gemini-3.8-flash-tts', 'gemini-3.8-flash-tts'],
		['gemini-2.5-pro-preview-tts', 'gemini-2.5-pro-preview-tts'],
		['gemini-3.8-flash-tts-001', 'gemini-3.8-flash-tts-001']
	])('en voz, %s se guarda como %s', (written, model) => {
		expect(of('speech', written)).toEqual({ ok: true, model });
	});

	it.each([
		'gemini-3.8-flash',
		'gpt-4o-mini-tts',
		'openai/tts-1',
		'Gemini-3.8-tts',
		'gemini-tts/x'
	])('en voz rechaza %s', (written) => {
		expect(of('speech', written)).toEqual({ ok: false, reason: 'model_not_speech' });
	});

	it('rechaza el vacío, los espacios interiores y lo demasiado largo', () => {
		expect(of('chat', '   ')).toEqual({ ok: false, reason: 'model_required' });
		expect(of('chat', 'un modelo')).toEqual({ ok: false, reason: 'model_format' });
		expect(of('chat', 'a'.repeat(MODEL_MAX_LENGTH))).toMatchObject({ ok: true });
		expect(of('chat', 'a'.repeat(MODEL_MAX_LENGTH + 1))).toEqual({
			ok: false,
			reason: 'model_format'
		});
	});

	it('rechaza un modelo que ya es de respaldo', () => {
		expect(of('chat', 'x/uno', ['x/dos', 'x/uno'])).toEqual({
			ok: false,
			reason: 'model_is_fallback'
		});
	});

	it('la transcripción no se cambia aquí', () => {
		expect(acceptsModelChange('transcription')).toBe(false);
		expect(acceptsModelChange('speech')).toBe(true);
		expect(of('transcription', 'x/uno')).toEqual({ ok: false, reason: 'model_not_editable' });
	});
});
