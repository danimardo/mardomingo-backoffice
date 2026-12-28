// Exportación al formato del fichero (spec 005, IM-FR-22 a IM-FR-24): pura y siempre reimportable.
import { describe, expect, it } from 'vitest';
import { AppFile } from './format';
import {
	exportAppFile,
	type ExportableApp,
	type ExportableOperation,
	type ExportResult
} from './export';

/** Resultado de una exportación que debe haber salido bien. */
function exported(result: ExportResult) {
	if (!result.ok) throw new Error(`la exportación falló: ${JSON.stringify(result.issues)}`);
	return result;
}

const APP: ExportableApp = {
	slug: 'secretario',
	name: 'Secretario AI',
	description: 'Asistente de escritura',
	clientTypes: ['desktop'],
	allowedOrigins: [],
	links: { landing: { type: 'internal' } },
	minAppVersion: '4.0.0',
	recommendedAppVersion: null,
	enforceVersion: true,
	supportEmail: 'soporte@mardomingo.com',
	syncSchema: { categories: { notes: { strategy: 'block' } } }
};

function operation(overrides: Partial<ExportableOperation> = {}): ExportableOperation {
	return {
		key: 'improve',
		name: 'Mejorar',
		kind: 'chat',
		mode: 'libre',
		temperatureMilli: 700,
		maxOutputTokens: 4096,
		reasoningEffort: null,
		timeoutMs: 30_000,
		capabilities: { image_input: false, structured_output: false, tools: false },
		limits: {},
		groupLabel: null,
		model: 'modelo/uno',
		fallbackModels: ['modelo/dos'],
		maxCostMicro: 12_000_000,
		marginOverridePpm: null,
		estimatedMaxCostMicroUsd: null,
		transcriptionConfig: null,
		speechConfig: null,
		...overrides
	};
}

describe('exportAppFile (spec 005)', () => {
	it('produce un fichero válido que el importador acepta', () => {
		const { file } = exported(exportAppFile(APP, [operation()]));
		expect(AppFile.safeParse(file).success).toBe(true);
		expect(file.format_version).toBe(1);
		expect(file.app.slug).toBe('secretario');
	});

	it('lleva los valores vigentes como propuesta, sin identificadores, fechas ni estado', () => {
		const { file } = exported(exportAppFile(APP, [operation({ marginOverridePpm: 3_000_000 })]));
		expect(file.operations[0]?.proposal).toEqual({
			model: 'modelo/uno',
			fallback_models: ['modelo/dos'],
			max_cost_micro: 12_000_000,
			margin_ppm: 3_000_000,
			estimated_max_cost_micro_usd: null
		});
		const text = JSON.stringify(file);
		for (const forbidden of [
			'"id"',
			'created_at',
			'updated_at',
			'maintenance',
			'settings_overrides',
			'status'
		]) {
			expect(text, forbidden).not.toContain(forbidden);
		}
	});

	it('[BE-FR-77] lleva el razonamiento solo si está definido y el fichero sin él sigue valiendo', () => {
		const { file } = exported(
			exportAppFile(APP, [
				operation({ key: 'a', reasoningEffort: 'high' }),
				operation({ key: 'b' })
			])
		);
		expect(file.operations[0]?.reasoning_effort).toBe('high');
		expect(file.operations[1]).not.toHaveProperty('reasoning_effort');
		expect(AppFile.safeParse(file).success).toBe(true);
	});

	it.each([
		['auto', 'chat'],
		['high', 'speech']
	])(
		'[BE-FR-77] no entrega un fichero con razonamiento «%s» en una operación %s',
		(effort, kind) => {
			const speech = {
				provider: 'gemini' as const,
				maxSpeakers: 2 as const,
				maxTurnsPerRequest: 10,
				maxCharsPerRequest: 4000,
				supportsSpeed: false,
				sampleRate: 24_000 as const,
				languages: ['es']
			};
			const result = exportAppFile(APP, [
				operation({
					kind,
					reasoningEffort: effort,
					...(kind === 'speech'
						? { maxOutputTokens: null, model: null, fallbackModels: [], speechConfig: speech }
						: {})
				})
			]);
			expect(result.ok).toBe(false);
		}
	);

	it('incluye las operaciones inactivas y las de todos los tipos', () => {
		const transcription = {
			primary: { enabled: true, model: 'voz/uno', timeout_ms: 60_000, retry_delays_ms: [100] },
			backup: null
		};
		const speech = {
			provider: 'gemini' as const,
			maxSpeakers: 2 as const,
			maxTurnsPerRequest: 10,
			maxCharsPerRequest: 4000,
			supportsSpeed: false,
			sampleRate: 24_000 as const,
			languages: ['es']
		};
		const { file } = exported(
			exportAppFile(APP, [
				operation({ key: 'a' }),
				operation({
					key: 't',
					kind: 'transcription',
					maxOutputTokens: null,
					model: null,
					fallbackModels: [],
					transcriptionConfig: transcription
				}),
				operation({
					key: 'v',
					kind: 'speech',
					maxOutputTokens: null,
					model: null,
					fallbackModels: [],
					speechConfig: speech
				}),
				operation({ key: 'i', kind: 'image', maxOutputTokens: null })
			])
		);
		expect(AppFile.safeParse(file).success).toBe(true);
		expect(file.operations.map((op) => op.key)).toEqual(['a', 't', 'v', 'i']);
	});

	it('omite las operaciones de modo plantilla y las devuelve aparte', () => {
		const result = exported(
			exportAppFile(APP, [operation({ key: 'a' }), operation({ key: 'p', mode: 'plantilla' })])
		);
		expect(result.file.operations.map((op) => op.key)).toEqual(['a']);
		expect(result.omitted).toEqual(['p']);
		expect(AppFile.safeParse(result.file).success).toBe(true);
	});

	it('una app sin operaciones produce una lista vacía válida', () => {
		const { file } = exported(exportAppFile(APP, []));
		expect(file.operations).toEqual([]);
		expect(AppFile.safeParse(file).success).toBe(true);
	});

	it('el orden de las claves es estable', () => {
		const first = exported(exportAppFile(APP, [operation()])).file;
		const second = exported(exportAppFile(APP, [operation()])).file;
		expect(JSON.stringify(first)).toBe(JSON.stringify(second));
		expect(Object.keys(first)).toEqual(['format_version', 'app', 'sync_schema', 'operations']);
	});

	it('si un dato guardado no cumple el formato, informa en vez de entregar un fichero roto', () => {
		const result = exportAppFile({ ...APP, minAppVersion: '4.0' }, [operation()]);
		expect(result.ok).toBe(false);
		if (!result.ok)
			expect(result.issues).toEqual([{ path: 'app.min_app_version', code: 'invalid_version' }]);
	});
});
