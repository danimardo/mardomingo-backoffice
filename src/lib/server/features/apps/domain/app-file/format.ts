// Formato del fichero de aplicación, versión 1 (spec 005, contracts/app-file-format.md). Puro: solo Zod y utilidades sin I/O.
// Es la autoridad del importador y la fuente del JSON Schema; el fichero describe la app, sus operaciones y su esquema de
// sincronización, y PROPONE modelo, respaldos, tope y margen (`proposal`), que el administrador aprueba en la vista previa.
import { acceptsReasoningEffort, REASONING_EFFORTS } from '../reasoning';
import { z } from 'zod';
import { parseVersion } from '$lib/server/shared/semver';
import {
	AllowedOrigins,
	AppLinks,
	Capabilities,
	ClientTypes,
	FallbackModels,
	OperationLimits,
	SpeechConfig,
	SyncSchema,
	TranscriptionConfig
} from '../../json-schemas';
import { isValidSlug } from '../slug';

/** Única versión del formato que admite el importador hoy. Un cambio incompatible exige la 2 (contrato, «Versionado»). */
export const FORMAT_VERSION = 1;

/** Tipos de operación del catálogo (misma lista que la columna `kind`). */
export const FILE_OPERATION_KINDS = Object.freeze([
	'chat',
	'transcription',
	'image',
	'speech'
] as const);

const Text = z.string().min(1);
const PositiveInt = z.int().positive();
const NonNegativeInt = z.int().nonnegative();
const MIN_MARGIN_PPM = 1_000_000;

// Misma forma que la clave de operación de la API (`ai/contract.ts`): admite guion bajo y guion (p. ej. `image-generation`).
const OperationKey = z
	.string()
	.regex(/^[a-z][a-z0-9_-]*$/)
	.max(64);

const VersionText = z.string().refine((value) => parseVersion(value) !== null, {
	message: 'invalid_version'
});

const FileApp = z
	.strictObject({
		slug: z.string().refine(isValidSlug, { message: 'invalid_slug' }),
		name: Text,
		description: z.string().default(''),
		client_types: ClientTypes,
		allowed_origins: AllowedOrigins.default([]),
		links: AppLinks,
		min_app_version: VersionText.nullish(),
		recommended_app_version: VersionText.nullish(),
		enforce_version: z.boolean().optional(),
		support_email: z.email().nullish()
	})
	.superRefine((app, context) => {
		if (app.enforce_version === true && (app.min_app_version ?? null) === null) {
			context.addIssue({
				code: 'custom',
				message: 'enforce_version_needs_min',
				path: ['enforce_version']
			});
		}
	});

/** Propuestas del fichero: solo precargan la vista previa; las decide el administrador (IM-FR-04). */
const FileProposal = z
	.strictObject({
		model: Text.nullish(),
		fallback_models: FallbackModels.optional(),
		max_cost_micro: PositiveInt.nullish(),
		margin_ppm: z.int().min(MIN_MARGIN_PPM).nullish(),
		estimated_max_cost_micro_usd: NonNegativeInt.nullish()
	})
	.superRefine((proposal, context) => {
		const model = proposal.model ?? null;
		if (model !== null && (proposal.fallback_models ?? []).includes(model)) {
			context.addIssue({
				code: 'custom',
				message: 'fallback_repeats_model',
				path: ['fallback_models']
			});
		}
	});

// En la versión 1 solo hay modo libre: las plantillas (mensajes, variables, formato de respuesta) no forman parte del fichero.
/** Campo `mode`; se exporta para que el JSON Schema lo estreche al modo libre. */
export const FileMode = z
	.enum(['libre', 'plantilla'])
	.default('libre')
	.refine((mode) => mode === 'libre', { message: 'mode_unsupported' });

const FileOperation = z
	.strictObject({
		key: OperationKey,
		name: Text,
		kind: z.enum(FILE_OPERATION_KINDS),
		mode: FileMode,
		temperature_milli: z.int().min(0).max(2000).optional(),
		max_output_tokens: PositiveInt.nullish(),
		reasoning_effort: z.enum(REASONING_EFFORTS).nullish(),
		timeout_ms: PositiveInt,
		capabilities: Capabilities,
		limits: OperationLimits.default({}),
		group_label: z.string().nullish(),
		transcription_config: TranscriptionConfig.nullish(),
		speech_config: SpeechConfig.nullish(),
		proposal: FileProposal.optional()
	})
	.superRefine((operation, context) => {
		if (operation.kind === 'chat' && (operation.max_output_tokens ?? null) === null) {
			context.addIssue({
				code: 'custom',
				message: 'max_output_tokens_required',
				path: ['max_output_tokens']
			});
		}
		if ((operation.reasoning_effort ?? null) !== null && !acceptsReasoningEffort(operation.kind)) {
			context.addIssue({
				code: 'custom',
				message: 'reasoning_effort_kind_mismatch',
				path: ['reasoning_effort']
			});
		}
		if (
			(operation.kind === 'transcription') !==
			((operation.transcription_config ?? null) !== null)
		) {
			context.addIssue({
				code: 'custom',
				message: 'transcription_config_mismatch',
				path: ['transcription_config']
			});
		}
		if ((operation.kind === 'speech') !== ((operation.speech_config ?? null) !== null)) {
			context.addIssue({
				code: 'custom',
				message: 'speech_config_mismatch',
				path: ['speech_config']
			});
		}
	});

/** Campo `format_version`; se exporta para que el JSON Schema lo estreche a la versión admitida. */
export const FormatVersionField = z.int().refine((version) => version === FORMAT_VERSION, {
	message: 'format_version'
});

export const AppFile = z
	.strictObject({
		$schema: z.string().optional(),
		format_version: FormatVersionField,
		app: FileApp,
		sync_schema: SyncSchema,
		operations: z.array(FileOperation)
	})
	.superRefine((file, context) => {
		const seen = new Set<string>();
		file.operations.forEach((operation, index) => {
			if (seen.has(operation.key)) {
				context.addIssue({
					code: 'custom',
					message: 'duplicate_key',
					path: ['operations', index, 'key']
				});
			}
			seen.add(operation.key);
		});
	});

export type AppFile = z.infer<typeof AppFile>;
export type AppFileOperation = AppFile['operations'][number];
export type AppFileProposal = z.infer<typeof FileProposal>;

/** Un problema del fichero: dónde (ruta legible, p. ej. `operations[2].key`) y un código estable que la interfaz traduce. */
export interface FileIssue {
	readonly path: string;
	readonly code: string;
}

function pathText(path: readonly PropertyKey[]): string {
	let text = '';
	for (const segment of path) {
		if (typeof segment === 'number') text += `[${String(segment)}]`;
		else text += text === '' ? String(segment) : `.${String(segment)}`;
	}
	return text;
}

function codeOf(issue: z.core.$ZodIssue): string {
	switch (issue.code) {
		case 'custom':
			return issue.message;
		case 'invalid_type':
			return issue.message.includes('received undefined') ? 'required' : 'invalid_type';
		case 'too_small':
		case 'too_big':
			return 'out_of_range';
		case 'invalid_format':
			return 'invalid_format';
		case 'invalid_union':
		case 'invalid_value':
			return 'invalid_value';
		default:
			return issue.code;
	}
}

/** Convierte los problemas de Zod en `{ path, code }` con códigos estables; las claves desconocidas salen una por clave. */
export function fileIssuesOf(error: z.ZodError): FileIssue[] {
	const issues: FileIssue[] = [];
	for (const issue of error.issues) {
		if (issue.code === 'unrecognized_keys') {
			for (const key of issue.keys) {
				issues.push({ path: pathText([...issue.path, key]), code: 'unknown_field' });
			}
			continue;
		}
		issues.push({ path: pathText(issue.path), code: codeOf(issue) });
	}
	return issues;
}
