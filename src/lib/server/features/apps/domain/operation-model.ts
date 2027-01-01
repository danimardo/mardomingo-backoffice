// Modelo que se asigna a una operación desde su ficha (BE-FR-77, BE-FR-61). Puro. En chat e imagen el modelo lo comprueba `ai` contra el
// catálogo guardado de OpenRouter; la voz va directa a Google y su modelo no está en ese catálogo, así que aquí se exige al menos la
// forma de un modelo de voz de Gemini (ADR 0014). Que Google lo sirva de verdad solo se sabe al usarlo.
export const MODEL_MAX_LENGTH = 200;

export type OperationModelIssue =
	| 'model_required'
	| 'model_format'
	| 'model_not_speech'
	| 'model_is_fallback'
	| 'model_not_editable';

export interface OperationModelInput {
	readonly kind: 'chat' | 'transcription' | 'image' | 'speech';
	readonly model: string;
	readonly fallbackModels: readonly string[];
}

export type OperationModelResult =
	| { readonly ok: true; readonly model: string }
	| { readonly ok: false; readonly reason: OperationModelIssue };

const SPEECH_MODEL = /^gemini-(?:[a-z0-9.]+-)*tts(?:-[a-z0-9.]+)*$/;

/** La transcripción no usa `model`: sus modelos van en `transcription_config`. */
export function acceptsModelChange(kind: string): boolean {
	return kind !== 'transcription';
}

/** En voz, el nombre sin el prefijo `google/` de OpenRouter, que Google no conoce; en lo demás, tal cual. */
export function modelNameOf(kind: string, model: string): string {
	return kind === 'speech' ? model.replace(/^google\//, '') : model;
}

/** Si el nombre (ya sin prefijo) tiene la forma de un modelo de voz de Gemini. */
export function isSpeechModel(model: string): boolean {
	return SPEECH_MODEL.test(model);
}

/** Normaliza y valida el modelo escrito. En voz quita el prefijo `google/` de OpenRouter, que Google no conoce. */
export function operationModelOf(input: OperationModelInput): OperationModelResult {
	if (!acceptsModelChange(input.kind)) return { ok: false, reason: 'model_not_editable' };
	const written = input.model.trim();
	if (written === '') return { ok: false, reason: 'model_required' };
	if (written.length > MODEL_MAX_LENGTH || /\s/.test(written)) {
		return { ok: false, reason: 'model_format' };
	}
	const model = modelNameOf(input.kind, written);
	if (input.kind === 'speech' && !isSpeechModel(model)) {
		return { ok: false, reason: 'model_not_speech' };
	}
	if (input.fallbackModels.includes(model)) return { ok: false, reason: 'model_is_fallback' };
	return { ok: true, model };
}
