// App `lexvox` y sus 15 operaciones de chat libre, como las configuraría el administrador (spec 002, LV-FR-01, LV-FR-02,
// LV-FR-04; `docs/operaciones/lexvox-configuracion.md`). Es un espejo de prueba: la semilla de producción no la crea (la
// configura el administrador en el panel). Los modelos son datos de prueba, no los aprobados.
import { createApp, updateSetting } from '$lib/server/features/apps';
import { addOperation, type AppsTestContext } from './apps';

export const LEXVOX_SLUG = 'lexvox';

export const LEXVOX_TASKS = ['translate', 'glossary', 'vision', 'script', 'layout'] as const;
export const LEXVOX_LEVELS = ['eco', 'balanced', 'max'] as const;

export type LexvoxTask = (typeof LEXVOX_TASKS)[number];
export type LexvoxLevel = (typeof LEXVOX_LEVELS)[number];

/** Modelo principal y de respaldo de cada nivel (de prueba). */
export const LEXVOX_MODELS: Readonly<Record<LexvoxLevel, { model: string; fallback: string }>> = {
	eco: { model: 'mistralai/mistral-small', fallback: 'openai/gpt-5.6-luna' },
	balanced: { model: 'openai/gpt-5.6-luna', fallback: 'mistralai/mistral-small' },
	max: { model: 'anthropic/claude-haiku-5.5', fallback: 'openai/gpt-5.6-luna' }
};

/** Temperatura fija de cada tarea, en milésimas: 0,2 salvo el guion (0,7). */
export const LEXVOX_TEMPERATURE_MILLI: Readonly<Record<LexvoxTask, number>> = {
	translate: 200,
	glossary: 200,
	vision: 200,
	script: 700,
	layout: 200
};

export const LEXVOX_LIMITS = {
	ai_requests_per_minute: 120,
	max_text_chars: 100_000,
	max_image_mb: 2
} as const;

/** Tiempo máximo de la operación: ≥ 180 s en texto y visión (LV-FR-04). */
export const LEXVOX_TIMEOUT_MS = 180_000;

export interface LexvoxSeed {
	readonly appId: string;
	readonly operationIds: Readonly<Record<string, string>>;
}

/** Crea la app y sus operaciones; antes sube el global de peticiones por minuto, porque una app no puede superarlo. */
export function seedLexvox(ctx: AppsTestContext): LexvoxSeed {
	updateSetting(ctx.deps, {
		actorId: ctx.adminId,
		key: 'ai_requests_per_minute',
		value: LEXVOX_LIMITS.ai_requests_per_minute,
		reason: 'Alta de LexVox: hasta 120 peticiones por minuto'
	});
	const app = createApp(ctx.deps, ctx.adminId, {
		slug: LEXVOX_SLUG,
		name: 'LexVox',
		description: 'App de escritorio que traduce libros y crea podcasts',
		clientTypes: ['desktop'],
		links: { landing: { type: 'internal' } },
		// LexVox no sincroniza documentos, pero el esquema exige al menos una categoría.
		syncSchema: { categories: { notas: { strategy: 'block' } } },
		allowedOrigins: [],
		enforceVersion: false,
		settingsOverrides: { ...LEXVOX_LIMITS }
	});
	const operationIds: Record<string, string> = {};
	for (const task of LEXVOX_TASKS) {
		for (const level of LEXVOX_LEVELS) {
			const key = `${task}_${level}`;
			operationIds[key] = addOperation(ctx, app.id, {
				key,
				name: `${task} ${level}`,
				kind: 'chat',
				mode: 'libre',
				model: LEXVOX_MODELS[level].model,
				fallbackModels: [LEXVOX_MODELS[level].fallback],
				temperatureMilli: LEXVOX_TEMPERATURE_MILLI[task],
				maxOutputTokens: task === 'script' ? 6_000 : 4_000,
				maxCostMicro: 500_000_000,
				timeoutMs: LEXVOX_TIMEOUT_MS,
				capabilities: {
					image_input: task === 'vision',
					structured_output: false,
					tools: false
				},
				active: true,
				reason: 'Alta de prueba de LexVox'
			});
		}
	}
	return { appId: app.id, operationIds };
}

/**
 * Las tres operaciones de voz de LexVox (spec 002, fase 3; LV-FR-14 a LV-FR-17; T046). Son datos de prueba: el modelo y el
 * proveedor de cada nivel los elige el administrador en el panel.
 */
export const LEXVOX_SPEECH: Readonly<
	Record<
		string,
		{
			provider: 'gemini' | 'openai';
			model: string;
			maxSpeakers: 1 | 2;
			supportsSpeed: boolean;
		}
	>
> = {
	speech_eco: { provider: 'openai', model: 'openai-tts-test', maxSpeakers: 1, supportsSpeed: true },
	speech_balanced: {
		provider: 'gemini',
		model: 'gemini-tts-test',
		maxSpeakers: 2,
		supportsSpeed: false
	},
	speech_max: {
		provider: 'gemini',
		model: 'gemini-tts-pro-test',
		maxSpeakers: 2,
		supportsSpeed: false
	}
};

/** Añade las operaciones de voz a una app ya sembrada y devuelve su id por clave. */
export function seedLexvoxSpeech(ctx: AppsTestContext, appId: string): Record<string, string> {
	const ids: Record<string, string> = {};
	for (const [key, spec] of Object.entries(LEXVOX_SPEECH)) {
		ids[key] = addOperation(ctx, appId, {
			key,
			name: key,
			kind: 'speech',
			mode: 'libre',
			model: spec.model,
			maxCostMicro: 500_000_000,
			timeoutMs: 120_000,
			capabilities: { image_input: false, structured_output: false, tools: false },
			speechConfig: {
				provider: spec.provider,
				maxSpeakers: spec.maxSpeakers,
				maxTurnsPerRequest: 100,
				maxCharsPerRequest: 20_000,
				supportsSpeed: spec.supportsSpeed,
				sampleRate: 24_000,
				languages: ['es', 'en']
			},
			active: true,
			reason: 'Alta de prueba de la voz de LexVox'
		});
	}
	return ids;
}
