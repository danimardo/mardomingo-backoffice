// Formato del fichero de aplicación, versión 1 (spec 005, contracts/app-file-format.md): validación estricta y códigos de error.
import { describe, expect, it } from 'vitest';
import { AppFile, FORMAT_VERSION, fileIssuesOf } from './format';

type Json = Record<string, unknown>;

function operation(overrides: Json = {}): Json {
	return {
		key: 'describe_prompt',
		name: 'Descripción de un prompt',
		kind: 'chat',
		mode: 'libre',
		temperature_milli: 300,
		max_output_tokens: 80,
		timeout_ms: 30_000,
		capabilities: { image_input: false, structured_output: false, tools: false },
		limits: { max_text_chars: 4000 },
		proposal: { model: 'modelo/ejemplo', fallback_models: [], max_cost_micro: 500_000 },
		...overrides
	};
}

function app(overrides: Json = {}): Json {
	return {
		slug: 'secretario',
		name: 'Secretario AI',
		client_types: ['desktop'],
		links: { landing: { type: 'internal' } },
		...overrides
	};
}

/** Copia del objeto sin una clave (para probar campos obligatorios ausentes). */
function without(source: Json, key: string): Json {
	return Object.fromEntries(Object.entries(source).filter(([name]) => name !== key));
}

function file(overrides: Json = {}): Json {
	return {
		format_version: 1,
		app: app(),
		sync_schema: { categories: { notes: { strategy: 'block' } } },
		operations: [operation()],
		...overrides
	};
}

function codesOf(input: unknown): string[] {
	const result = AppFile.safeParse(input);
	if (result.success) return [];
	return fileIssuesOf(result.error).map((issue) => `${issue.path}:${issue.code}`);
}

describe('AppFile (spec 005)', () => {
	it('declara la versión 1 como la única admitida', () => {
		expect(FORMAT_VERSION).toBe(1);
	});

	it('acepta un fichero válido y rellena los valores por defecto', () => {
		const result = AppFile.safeParse(file());
		expect(result.success).toBe(true);
		if (!result.success) return;
		expect(result.data.app.description).toBe('');
		expect(result.data.app.allowed_origins).toEqual([]);
		expect(result.data.operations[0]?.mode).toBe('libre');
	});

	it('acepta `$schema` y una lista de operaciones vacía', () => {
		expect(
			AppFile.safeParse(file({ $schema: 'https://x.test/esquema', operations: [] })).success
		).toBe(true);
	});

	it('rechaza una clave desconocida en la raíz, en la app, en una operación y en la propuesta', () => {
		expect(codesOf(file({ extra: 1 }))).toEqual(['extra:unknown_field']);
		expect(codesOf(file({ app: app({ settings_overrides: {} }) }))).toEqual([
			'app.settings_overrides:unknown_field'
		]);
		expect(codesOf(file({ operations: [operation({ active: true })] }))).toEqual([
			'operations[0].active:unknown_field'
		]);
		expect(
			codesOf(
				file({
					operations: [operation({ proposal: { model: 'a/b', max_cost_micro: 1, extra: 1 } })]
				})
			)
		).toEqual(['operations[0].proposal.extra:unknown_field']);
	});

	it('rechaza una versión distinta de 1 indicando el campo', () => {
		expect(codesOf(file({ format_version: 2 }))).toEqual(['format_version:format_version']);
		expect(codesOf(file({ format_version: '1' }))).toEqual(['format_version:invalid_type']);
		expect(codesOf(without(file(), 'format_version'))).toEqual(['format_version:required']);
	});

	it('rechaza el modo plantilla con su código propio', () => {
		expect(codesOf(file({ operations: [operation({ mode: 'plantilla' })] }))).toEqual([
			'operations[0].mode:mode_unsupported'
		]);
	});

	it('rechaza claves de operación repetidas señalando la segunda', () => {
		expect(codesOf(file({ operations: [operation(), operation()] }))).toEqual([
			'operations[1].key:duplicate_key'
		]);
	});

	it('admite claves con guion (como las de la API) y rechaza mayúsculas o espacios', () => {
		expect(
			AppFile.safeParse(file({ operations: [operation({ key: 'image-generation' })] })).success
		).toBe(true);
		expect(codesOf(file({ operations: [operation({ key: 'Describe prompt' })] }))).toEqual([
			'operations[0].key:invalid_format'
		]);
	});

	it('rechaza importes decimales o negativos', () => {
		expect(
			codesOf(file({ operations: [operation({ proposal: { max_cost_micro: 1.5 } })] }))
		).toEqual(['operations[0].proposal.max_cost_micro:invalid_type']);
		expect(codesOf(file({ operations: [operation({ timeout_ms: -1 })] }))).toEqual([
			'operations[0].timeout_ms:out_of_range'
		]);
		expect(
			codesOf(file({ operations: [operation({ proposal: { margin_ppm: 999_999 } })] }))
		).toEqual(['operations[0].proposal.margin_ppm:out_of_range']);
	});

	it('rechaza un slug no válido y exige tipos de cliente y enlaces', () => {
		expect(codesOf(file({ app: app({ slug: 'Mala App' }) }))).toEqual(['app.slug:invalid_slug']);
		expect(codesOf(file({ app: without(app(), 'client_types') }))).toEqual([
			'app.client_types:required'
		]);
	});

	it('exige versión mínima cuando se fuerza la versión y valida su forma', () => {
		expect(codesOf(file({ app: app({ enforce_version: true }) }))).toEqual([
			'app.enforce_version:enforce_version_needs_min'
		]);
		expect(codesOf(file({ app: app({ min_app_version: '4.0' }) }))).toEqual([
			'app.min_app_version:invalid_version'
		]);
		expect(
			AppFile.safeParse(file({ app: app({ min_app_version: '4.0.0', enforce_version: true }) }))
				.success
		).toBe(true);
	});

	it('una operación de chat exige max_output_tokens', () => {
		expect(codesOf(file({ operations: [operation({ max_output_tokens: null })] }))).toEqual([
			'operations[0].max_output_tokens:max_output_tokens_required'
		]);
	});

	it('transcription_config solo va en las de transcripción y es obligatorio en ellas', () => {
		const transcription = {
			primary: { enabled: true, model: 'voz/uno', timeout_ms: 60_000, retry_delays_ms: [] },
			backup: null
		};
		expect(
			codesOf(file({ operations: [operation({ transcription_config: transcription })] }))
		).toEqual(['operations[0].transcription_config:transcription_config_mismatch']);
		expect(
			codesOf(
				file({
					operations: [
						operation({
							kind: 'transcription',
							max_output_tokens: null,
							transcription_config: null
						})
					]
				})
			)
		).toEqual(['operations[0].transcription_config:transcription_config_mismatch']);
		expect(
			AppFile.safeParse(
				file({
					operations: [
						operation({
							kind: 'transcription',
							max_output_tokens: null,
							transcription_config: transcription
						})
					]
				})
			).success
		).toBe(true);
	});

	it('speech_config solo va en las de voz y es obligatorio en ellas', () => {
		const speech = {
			provider: 'gemini',
			maxSpeakers: 2,
			maxTurnsPerRequest: 20,
			maxCharsPerRequest: 4000,
			supportsSpeed: false,
			sampleRate: 24_000,
			languages: ['es']
		};
		expect(codesOf(file({ operations: [operation({ speech_config: speech })] }))).toEqual([
			'operations[0].speech_config:speech_config_mismatch'
		]);
		expect(
			codesOf(
				file({
					operations: [operation({ kind: 'speech', max_output_tokens: null, speech_config: null })]
				})
			)
		).toEqual(['operations[0].speech_config:speech_config_mismatch']);
		expect(
			AppFile.safeParse(
				file({
					operations: [
						operation({ kind: 'speech', max_output_tokens: null, speech_config: speech })
					]
				})
			).success
		).toBe(true);
	});

	it('rechaza respaldos repetidos y que el respaldo repita el modelo principal', () => {
		expect(
			codesOf(
				file({ operations: [operation({ proposal: { model: 'a/b', fallback_models: ['a/b'] } })] })
			)
		).toEqual(['operations[0].proposal.fallback_models:fallback_repeats_model']);
	});

	it('rechaza el nombre de una categoría de sincronización que no es válido', () => {
		expect(
			codesOf(file({ sync_schema: { categories: { '1mala': { strategy: 'block' } } } }))
		).toEqual(['sync_schema.categories.1mala:invalid_key']);
	});

	it('rechaza un tipo de operación o de enlace desconocido', () => {
		expect(codesOf(file({ operations: [operation({ kind: 'video' })] }))).toEqual([
			'operations[0].kind:invalid_value'
		]);
		expect(codesOf(file({ app: app({ links: { landing: { type: 'otro' } } }) }))).toEqual([
			'app.links.landing.type:invalid_value'
		]);
	});

	it('rechaza algo que no es un objeto', () => {
		for (const value of [null, [], 'texto', 3]) {
			expect(codesOf(value).length, JSON.stringify(value)).toBeGreaterThan(0);
		}
	});
});
