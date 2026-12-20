// Validación semántica de la entrada de `/ai/speech` (spec 002, LV-FR-14 y LV-FR-16; T040). Puro: sin I/O. El esquema Zod del
// contrato ya garantiza la forma; aquí se aplican las capacidades de la operación (hablantes, turnos y caracteres por
// petición, velocidad e idioma) y se decide el código de error: `VALIDATION_ERROR` con el campo, o `PAYLOAD_TOO_LARGE`
// con el límite que se superó (`maxChars`, `maxTurns` o `maxSpeakers`).

export type Speaker = 'A' | 'B';

export interface SpeechCapabilities {
	readonly maxSpeakers: 1 | 2;
	readonly maxTurnsPerRequest: number;
	readonly maxCharsPerRequest: number;
	readonly supportsSpeed: boolean;
	readonly sampleRate: 24000;
	readonly languages: readonly string[];
}

export interface SpeechTurn {
	readonly speaker: Speaker;
	readonly text: string;
}

export interface SpeechInput {
	readonly language: string;
	readonly turns: readonly SpeechTurn[];
	readonly voices: Readonly<Partial<Record<Speaker, string>>>;
	readonly speed?: number | undefined;
}

export const MIN_SPEED = 0.5;
export const MAX_SPEED = 2;

export type SpeechInputResult =
	| { readonly ok: true; readonly characters: number; readonly speakers: readonly Speaker[] }
	| {
			readonly ok: false;
			readonly code: 'VALIDATION_ERROR' | 'PAYLOAD_TOO_LARGE';
			readonly details: Readonly<Record<string, string | number>>;
	  };

/** Caracteres de un texto (puntos de código, no unidades UTF-16): es lo que se cobra y se limita. */
export function countCharacters(text: string): number {
	return Array.from(text).length;
}

function invalid(field: string): SpeechInputResult {
	return { ok: false, code: 'VALIDATION_ERROR', details: { field } };
}

function tooLarge(details: Record<string, number>): SpeechInputResult {
	return { ok: false, code: 'PAYLOAD_TOO_LARGE', details };
}

export function checkSpeechInput(input: {
	readonly capabilities: SpeechCapabilities;
	readonly body: SpeechInput;
}): SpeechInputResult {
	const { capabilities, body } = input;

	if (!capabilities.languages.includes(body.language)) return invalid('language');
	if (body.turns.length === 0) return invalid('turns');
	if (body.turns.some((turn) => turn.text.trim().length === 0)) return invalid('turns');

	if (body.turns.length > capabilities.maxTurnsPerRequest) {
		return tooLarge({ maxTurns: capabilities.maxTurnsPerRequest });
	}
	const speakers = (['A', 'B'] as const).filter((speaker) =>
		body.turns.some((turn) => turn.speaker === speaker)
	);
	if (speakers.length > capabilities.maxSpeakers) {
		return tooLarge({ maxSpeakers: capabilities.maxSpeakers });
	}
	const characters = body.turns.reduce((sum, turn) => sum + countCharacters(turn.text), 0);
	if (characters > capabilities.maxCharsPerRequest) {
		return tooLarge({ maxChars: capabilities.maxCharsPerRequest });
	}

	// Una voz por cada hablante que aparece; una voz de un hablante ausente es un error del cliente.
	for (const speaker of speakers) {
		if (body.voices[speaker] === undefined) return invalid(`voices.${speaker}`);
	}
	for (const speaker of ['A', 'B'] as const) {
		if (body.voices[speaker] !== undefined && !speakers.includes(speaker)) {
			return invalid(`voices.${speaker}`);
		}
	}

	if (body.speed !== undefined) {
		if (!capabilities.supportsSpeed) return invalid('speed');
		if (body.speed < MIN_SPEED || body.speed > MAX_SPEED) return invalid('speed');
	}
	return { ok: true, characters, speakers };
}
