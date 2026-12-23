// Contrato de E07 · `POST /ai/chat` (contracts/api-v1.md E07, 1.6; FR-062, D-19; T156). Esquemas estrictos: un campo
// desconocido es `VALIDATION_ERROR`. La forma se valida aquí; lo que depende de la operación (modo, capacidades, tamaños)
// lo comprueba `domain/chat-input.ts`.
import { z } from 'zod';

/** Variable de plantilla: `nombre` con letras minúsculas, dígitos y guiones bajos (3.5). */
const VariableName = z
	.string()
	.regex(/^[a-z][a-z0-9_]*$/)
	.max(64);
/** Máximo de cargo que la app acepta por la petición, en microcréditos (BE-FR-106). Ausente: sin límite. */
const MaxChargeMicro = z.int().positive();
const OperationKey = z
	.string()
	.regex(/^[a-z][a-z0-9_-]*$/)
	.max(64);

/** Imagen en _data URL_ png, jpeg o webp; nunca una URL remota (api-v1 E07 3.3). */
const IMAGE_DATA_URL = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/;

const TextPart = z.strictObject({ type: z.literal('text'), text: z.string().max(2_000_000) });
const ImagePart = z.strictObject({
	type: z.literal('image_url'),
	image_url: z.strictObject({ url: z.string().regex(IMAGE_DATA_URL).max(8_000_000) })
});

const ToolCall = z.strictObject({
	id: z.string().min(1).max(128),
	type: z.literal('function'),
	function: z.strictObject({ name: z.string().min(1).max(128), arguments: z.string().max(200_000) })
});

export const ChatMessage = z.strictObject({
	role: z.enum(['system', 'user', 'assistant', 'tool']),
	content: z
		.union([z.string().max(2_000_000), z.array(z.union([TextPart, ImagePart])).min(1)])
		.optional(),
	tool_calls: z.array(ToolCall).min(1).optional(),
	tool_call_id: z.string().min(1).max(128).optional()
});
export type ChatMessage = z.infer<typeof ChatMessage>;

export const ResponseFormat = z.strictObject({
	type: z.literal('json_schema'),
	json_schema: z.strictObject({
		name: z.string().min(1).max(64),
		strict: z.boolean().optional(),
		schema: z.record(z.string(), z.unknown())
	})
});

export const Tool = z.strictObject({
	type: z.literal('function'),
	function: z.strictObject({
		name: z.string().min(1).max(64),
		description: z.string().max(1_000).optional(),
		parameters: z.record(z.string(), z.unknown())
	})
});

export const ToolChoice = z.union([
	z.enum(['auto', 'none', 'required']),
	z.strictObject({
		type: z.literal('function'),
		function: z.strictObject({ name: z.string().min(1).max(64) })
	})
]);

export const ChatRequestBody = z.strictObject({
	operation: OperationKey,
	messages: z.array(ChatMessage).min(1).optional(),
	variables: z.record(VariableName, z.string().max(2_000_000)).optional(),
	response_format: ResponseFormat.optional(),
	tools: z.array(Tool).min(1).optional(),
	tool_choice: ToolChoice.optional(),
	/** Tope de salida opcional (spec 002, LV-FR-05): la reserva usa la entrada real más este valor. Máximo: el de la operación. */
	maxOutputTokens: z.number().int().min(1).optional(),
	maxChargeMicro: MaxChargeMicro.optional()
});
export type ChatRequestBody = z.infer<typeof ChatRequestBody>;

/** `Idempotency-Key`: opcional; si llega, debe ser un UUID (BE-FR-81). */
export const IdempotencyKeyHeader = z.uuid();

/** Salida 200 (7.3). Nunca el modelo ni el proveedor (BE-FR-80 CA1). */
export interface ChatResponseBody {
	readonly text: string | null;
	readonly json: unknown;
	readonly structuredValid: boolean | null;
	readonly toolCalls: readonly unknown[] | null;
	readonly truncated: boolean;
	readonly operationId: string;
	readonly chargedMicro: number;
	/** Solo en la repetición gratuita de una operación no entregada: lo que se cobró la primera vez (BE-FR-105). */
	readonly originalChargedMicro?: number;
	readonly balance: {
		readonly totalMicro: number;
		readonly reservedMicro: number;
		readonly availableMicro: number;
		readonly debtMicro: number;
	};
	/** Consumo en tokens de la petición (spec 002, LV-FR-09). Opcional para el cliente; nunca revela el modelo. */
	readonly usage?: { readonly inputTokens: number; readonly outputTokens: number };
}

/** Lee la cabecera opcional de idempotencia. Un valor que no es UUID es un error de validación del campo. */
export function idempotencyKeyOf(
	value: string | null
): { readonly ok: true; readonly key: string | null } | { readonly ok: false } {
	if (value === null) return { ok: true, key: null };
	const parsed = IdempotencyKeyHeader.safeParse(value);
	return parsed.success ? { ok: true, key: parsed.data } : { ok: false };
}

/** E08 · `POST /ai/transcribe` (multipart): el fichero se acota con `max_audio_mb` de la app (api-v1 E08; T180). El MIME
 *  declarado no es prueba: la duración y la legibilidad las comprueba ffprobe en el servidor. */
export function transcriptionFormOf(maxAudioBytes: number) {
	return z.strictObject({
		operation: OperationKey,
		file: z.file().max(maxAudioBytes),
		// En un formulario llega como texto: solo dígitos, sin ceros a la izquierda ni coerciones.
		maxChargeMicro: z
			.string()
			.regex(/^[1-9]\d*$/)
			.transform(Number)
			.pipe(MaxChargeMicro)
			.optional()
	});
}

/** E09 · `POST /ai/image`: `prompt` en modo libre, o `variables` en plantilla (api-v1 E09; T180). */
export const ImageRequestBody = z.strictObject({
	operation: OperationKey,
	prompt: z.string().min(1).max(2_000_000).optional(),
	variables: z.record(VariableName, z.string().max(2_000_000)).optional(),
	maxChargeMicro: MaxChargeMicro.optional()
});
export type ImageRequestBody = z.infer<typeof ImageRequestBody>;

/** `POST /ai/speech` (spec 002, LV-FR-14): diálogo de uno o dos hablantes con la voz de cada uno. La forma se valida aquí; las
 *  capacidades de la operación (turnos, hablantes, caracteres, velocidad, idioma) las comprueba `domain/speech-input.ts`. */
export const SpeechRequestBody = z.strictObject({
	operation: OperationKey,
	language: z
		.string()
		.regex(/^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/)
		.max(16),
	turns: z
		.array(
			z.strictObject({
				speaker: z.enum(['A', 'B']),
				text: z.string().min(1).max(100_000)
			})
		)
		.min(1)
		.max(1_000),
	voices: z.strictObject({
		A: z.string().min(1).max(32).optional(),
		B: z.string().min(1).max(32).optional()
	}),
	speed: z.number().min(0.5).max(2).optional(),
	maxChargeMicro: MaxChargeMicro.optional()
});
export type SpeechRequestBody = z.infer<typeof SpeechRequestBody>;

/** Salida de `/ai/speech`: el audio en PCM s16le mono a 24 kHz, en base64. Nunca el modelo ni el proveedor. */
export interface SpeechResponseBody {
	readonly audio: string;
	readonly format: 'pcm_s16le_24000_mono';
	readonly durationMs: number;
	readonly characters: number;
	readonly operationId: string;
	readonly chargedMicro: number;
	readonly originalChargedMicro?: number;
	readonly balance: ChatResponseBody['balance'];
	readonly usage: { readonly characters: number };
}

/** Salida de E08 (api-v1 E08). Nunca el modelo ni el nombre del proveedor: solo `primary` o `backup`. */
export interface TranscriptionResponseBody {
	readonly text: string;
	readonly providerUsed: 'primary' | 'backup';
	readonly audioSeconds: number;
	readonly operationId: string;
	readonly chargedMicro: number;
	readonly originalChargedMicro?: number;
	readonly balance: ChatResponseBody['balance'];
}

/** Salida de E09 (api-v1 E09): la imagen como _data URL_, sin almacenarla. */
export interface ImageResponseBody {
	readonly imageDataUrl: string;
	readonly operationId: string;
	readonly chargedMicro: number;
	readonly originalChargedMicro?: number;
	readonly balance: ChatResponseBody['balance'];
}
