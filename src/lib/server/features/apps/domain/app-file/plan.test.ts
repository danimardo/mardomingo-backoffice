// Plan de importación (spec 005): qué se añade, qué ya existe y qué impide confirmar. Función pura.
import { describe, expect, it } from 'vitest';
import { AppFile } from './format';
import {
	planImport,
	type CurrentApp,
	type CurrentOperation,
	type ImportLimits,
	type OperationDecision
} from './plan';

const LIMITS: ImportLimits = {
	maxOperations: 50,
	maxOperationCostMicro: 250_000_000,
	maxMarginPpm: 4_000_000,
	maxTextChars: 200_000,
	maxImageMb: 10
};
const MODELS = new Set(['modelo/uno', 'modelo/dos', 'voz/uno', 'voz/dos']);

function operation(key: string, overrides: Record<string, unknown> = {}): Record<string, unknown> {
	return {
		key,
		name: `Operación ${key}`,
		kind: 'chat',
		temperature_milli: 300,
		max_output_tokens: 80,
		timeout_ms: 30_000,
		capabilities: { image_input: false, structured_output: false, tools: false },
		limits: { max_text_chars: 4000 },
		proposal: { model: 'modelo/uno', fallback_models: ['modelo/dos'], max_cost_micro: 500_000 },
		...overrides
	};
}

function fileOf(operations: Record<string, unknown>[], app: Record<string, unknown> = {}): AppFile {
	return AppFile.parse({
		format_version: 1,
		app: {
			slug: 'secretario',
			name: 'Secretario AI',
			client_types: ['desktop'],
			links: { landing: { type: 'internal' } },
			...app
		},
		sync_schema: { categories: { notes: { strategy: 'block' } } },
		operations
	});
}

function currentOperation(
	key: string,
	overrides: Partial<CurrentOperation> = {}
): CurrentOperation {
	return {
		key,
		name: `Operación ${key}`,
		kind: 'chat',
		mode: 'libre',
		temperatureMilli: 300,
		reasoningEffort: null,
		maxOutputTokens: 80,
		timeoutMs: 30_000,
		capabilities: { image_input: false, structured_output: false, tools: false },
		limits: { max_text_chars: 4000 },
		groupLabel: null,
		model: 'modelo/uno',
		fallbackModels: ['modelo/dos'],
		maxCostMicro: 500_000,
		marginOverridePpm: null,
		...overrides
	};
}

function currentApp(
	operations: CurrentOperation[],
	overrides: Partial<CurrentApp> = {}
): CurrentApp {
	return {
		name: 'Secretario AI',
		description: '',
		clientTypes: ['desktop'],
		allowedOrigins: [],
		links: { landing: { type: 'internal' } },
		minAppVersion: null,
		recommendedAppVersion: null,
		enforceVersion: false,
		supportEmail: null,
		syncSchema: { categories: { notes: { strategy: 'block' } } },
		operations,
		...overrides
	};
}

const ACTIVE: OperationDecision = {
	active: true,
	model: 'modelo/uno',
	fallbackModels: [],
	maxCostMicro: 500_000,
	marginPpm: null,
	estimatedMaxCostMicroUsd: null,
	primaryModel: null,
	backupModel: null
};

describe('planImport (spec 005)', () => {
	it('app nueva: todas las operaciones se añaden y se puede confirmar', () => {
		const plan = planImport(fileOf([operation('a'), operation('b')]), null, LIMITS, MODELS);
		expect(plan.app.exists).toBe(false);
		expect(plan.operations.map((op) => [op.key, op.status])).toEqual([
			['a', 'add'],
			['b', 'add']
		]);
		expect(plan.canConfirm).toBe(true);
		expect(plan.nothingToAdd).toBe(false);
	});

	it('app nueva sin operaciones: se puede crear solo la app', () => {
		const plan = planImport(fileOf([]), null, LIMITS, MODELS);
		expect(plan.canConfirm).toBe(true);
		expect(plan.nothingToAdd).toBe(false);
	});

	it('app existente: añade solo las claves que faltan y marca las demás como existentes', () => {
		const current = currentApp([currentOperation('a'), currentOperation('b')]);
		const plan = planImport(
			fileOf([operation('a'), operation('b'), operation('c')]),
			current,
			LIMITS,
			MODELS
		);
		expect(plan.operations.map((op) => [op.key, op.status])).toEqual([
			['a', 'exists'],
			['b', 'exists'],
			['c', 'add']
		]);
		expect(plan.canConfirm).toBe(true);
	});

	it('nada que añadir: todas existen, sin poder confirmar', () => {
		const current = currentApp([currentOperation('a')]);
		const plan = planImport(fileOf([operation('a')]), current, LIMITS, MODELS);
		expect(plan.nothingToAdd).toBe(true);
		expect(plan.canConfirm).toBe(false);
	});

	it('app existente y fichero sin operaciones: nada que añadir', () => {
		const plan = planImport(fileOf([]), currentApp([]), LIMITS, MODELS);
		expect(plan.nothingToAdd).toBe(true);
		expect(plan.canConfirm).toBe(false);
	});

	it('una clave existente con valores distintos no se toca y lista las diferencias', () => {
		const current = currentApp([
			currentOperation('a', { name: 'Otro nombre', timeoutMs: 10_000, maxCostMicro: 1_000_000 })
		]);
		const plan = planImport(fileOf([operation('a'), operation('b')]), current, LIMITS, MODELS);
		const existing = plan.operations.find((op) => op.key === 'a');
		expect(existing?.status).toBe('exists');
		expect(existing?.differences).toEqual(['name', 'timeout_ms', 'proposal.max_cost_micro']);
		expect(existing?.issues).toEqual([]);
	});

	it('una operación existente con un modelo desconocido no bloquea: no se importa', () => {
		const current = currentApp([currentOperation('a')]);
		const file = fileOf([
			operation('a', { proposal: { model: 'no/existe', max_cost_micro: 1 } }),
			operation('b')
		]);
		expect(planImport(file, current, LIMITS, MODELS).canConfirm).toBe(true);
	});

	it('identidad y sincronización distintas: solo avisos, no bloquean', () => {
		const current = currentApp([], {
			name: 'Nombre antiguo',
			syncSchema: { categories: { other: { strategy: 'block' } } }
		});
		const plan = planImport(fileOf([operation('a')]), current, LIMITS, MODELS);
		expect(plan.app.differences).toEqual(['name']);
		expect(plan.sync.differs).toBe(true);
		expect(plan.canConfirm).toBe(true);
	});

	it('una operación sin propuesta: la nueva pide un tope y la existente no tiene diferencias de propuesta', () => {
		const sinPropuesta = { proposal: undefined };
		const nueva = planImport(fileOf([operation('n', sinPropuesta)]), null, LIMITS, MODELS);
		expect(nueva.operations[0]?.effective).toMatchObject({
			model: null,
			fallbackModels: [],
			maxCostMicro: null,
			marginPpm: null,
			estimatedMaxCostMicroUsd: null
		});
		expect(nueva.operations[0]?.issues).toEqual([
			{ path: 'operations[0].proposal.max_cost_micro', code: 'cost_required' }
		]);
		const existente = planImport(
			fileOf([operation('a', sinPropuesta), operation('n', sinPropuesta)]),
			currentApp([currentOperation('a')]),
			LIMITS,
			MODELS
		);
		expect(existente.operations[0]?.differences).toEqual([]);
	});

	it('el margen distinto del guardado aparece como diferencia', () => {
		const current = currentApp([currentOperation('a', { marginOverridePpm: 3_000_000 })]);
		const file = fileOf([
			operation('a', { proposal: { model: 'modelo/uno', margin_ppm: 2_000_000 } }),
			operation('b')
		]);
		const existing = planImport(file, current, LIMITS, MODELS).operations[0];
		expect(existing?.differences).toContain('proposal.margin_ppm');
	});

	it('un margen dentro del rango se acepta', () => {
		const plan = planImport(fileOf([operation('a')]), null, LIMITS, MODELS, {
			a: { ...ACTIVE, marginPpm: 2_000_000 }
		});
		expect(plan.operations[0]?.issues).toEqual([]);
	});

	it('los campos opcionales omitidos toman sus valores por defecto al comparar con lo guardado', () => {
		const sinOpcionales = operation('a', {
			kind: 'image',
			temperature_milli: undefined,
			max_output_tokens: undefined
		});
		const current = currentApp([
			currentOperation('a', { kind: 'image', temperatureMilli: 700, maxOutputTokens: null })
		]);
		const plan = planImport(fileOf([sinOpcionales, operation('b')]), current, LIMITS, MODELS);
		expect(plan.operations[0]?.differences).toEqual([]);
	});

	it('con el catálogo vacío solo avisa si alguna operación nueva menciona modelos', () => {
		const sinModelos = fileOf([operation('a', { proposal: { max_cost_micro: 1 } })]);
		const vacio = planImport(sinModelos, null, LIMITS, new Set());
		expect(vacio.errors).toEqual([]);
		expect(vacio.canConfirm).toBe(true);
		const transcription = {
			primary: { enabled: true, model: 'voz/uno', timeout_ms: 60_000, retry_delays_ms: [] },
			backup: { model: 'voz/dos', timeout_ms: 60_000 }
		};
		const conVoz = fileOf([
			operation('t', {
				kind: 'transcription',
				max_output_tokens: null,
				transcription_config: transcription,
				proposal: { max_cost_micro: 1 }
			})
		]);
		expect(planImport(conVoz, null, LIMITS, new Set()).errors).toEqual([
			{ path: '', code: 'catalog_unavailable' }
		]);
	});

	it('el margen del administrador no baja de 1,0 y se rechaza si no es entero', () => {
		const file = fileOf([operation('a')]);
		const bajo = planImport(file, null, LIMITS, MODELS, { a: { ...ACTIVE, marginPpm: 500_000 } });
		expect(bajo.operations[0]?.issues).toContainEqual({
			path: 'operations[0].proposal.margin_ppm',
			code: 'margin_below_min'
		});
		const decimal = planImport(file, null, LIMITS, MODELS, {
			a: { ...ACTIVE, marginPpm: 2_000_000.5 }
		});
		expect(decimal.canConfirm).toBe(false);
	});

	it('el administrador puede cambiar el modelo principal de transcripción y se valida', () => {
		const transcription = {
			primary: { enabled: true, model: 'voz/uno', timeout_ms: 60_000, retry_delays_ms: [] },
			backup: null
		};
		const file = fileOf([
			operation('t', {
				kind: 'transcription',
				max_output_tokens: null,
				transcription_config: transcription,
				proposal: { max_cost_micro: 1 }
			})
		]);
		const ok = planImport(file, null, LIMITS, MODELS, {
			t: { ...ACTIVE, model: null, primaryModel: 'voz/dos' }
		});
		expect(ok.canConfirm).toBe(true);
		const mal = planImport(file, null, LIMITS, MODELS, {
			t: { ...ACTIVE, model: null, primaryModel: 'voz/inventada' }
		});
		expect(mal.operations[0]?.issues).toEqual([
			{ path: 'operations[0].transcription_config.primary.model', code: 'model_unknown' }
		]);
	});

	it('el orden de las claves JSON no cuenta como diferencia de sincronización', () => {
		const current = currentApp([], {
			syncSchema: { categories: { notes: { strategy: 'block' } } }
		});
		expect(planImport(fileOf([operation('a')]), current, LIMITS, MODELS).sync.differs).toBe(false);
	});

	it('señala modelo y respaldo desconocidos con su ruta', () => {
		const file = fileOf([
			operation('a', {
				proposal: {
					model: 'no/existe',
					fallback_models: ['modelo/dos', 'tampoco'],
					max_cost_micro: 1
				}
			})
		]);
		const plan = planImport(file, null, LIMITS, MODELS);
		expect(plan.operations[0]?.issues).toEqual([
			{ path: 'operations[0].proposal.model', code: 'model_unknown' },
			{ path: 'operations[0].proposal.fallback_models[1]', code: 'model_unknown' }
		]);
		expect(plan.canConfirm).toBe(false);
	});

	it('señala los modelos desconocidos de la configuración de transcripción', () => {
		const transcription = {
			primary: { enabled: true, model: 'voz/uno', timeout_ms: 60_000, retry_delays_ms: [] },
			backup: { model: 'voz/nueva', timeout_ms: 60_000 }
		};
		const file = fileOf([
			operation('t', {
				kind: 'transcription',
				max_output_tokens: null,
				transcription_config: transcription,
				proposal: { max_cost_micro: 1 }
			})
		]);
		expect(planImport(file, null, LIMITS, MODELS).operations[0]?.issues).toEqual([
			{ path: 'operations[0].transcription_config.backup.model', code: 'model_unknown' }
		]);
	});

	it('exige un tope de coste y lo limita al máximo permitido', () => {
		const sinTope = fileOf([operation('a', { proposal: { model: 'modelo/uno' } })]);
		expect(planImport(sinTope, null, LIMITS, MODELS).operations[0]?.issues).toEqual([
			{ path: 'operations[0].proposal.max_cost_micro', code: 'cost_required' }
		]);
		const excesivo = fileOf([
			operation('a', { proposal: { model: 'modelo/uno', max_cost_micro: 250_000_001 } })
		]);
		expect(planImport(excesivo, null, LIMITS, MODELS).operations[0]?.issues).toEqual([
			{ path: 'operations[0].proposal.max_cost_micro', code: 'cost_above_max' }
		]);
		const justo = fileOf([
			operation('a', { proposal: { model: 'modelo/uno', max_cost_micro: 250_000_000 } })
		]);
		expect(planImport(justo, null, LIMITS, MODELS).canConfirm).toBe(true);
	});

	it('limita el margen al máximo permitido', () => {
		const file = fileOf([
			operation('a', {
				proposal: { model: 'modelo/uno', max_cost_micro: 1, margin_ppm: 4_000_001 }
			})
		]);
		expect(planImport(file, null, LIMITS, MODELS).operations[0]?.issues).toEqual([
			{ path: 'operations[0].proposal.margin_ppm', code: 'margin_above_max' }
		]);
	});

	it('los límites de entrada de la operación no superan los topes globales', () => {
		const file = fileOf([
			operation('a', { limits: { max_text_chars: 200_001, max_image_mb: 11 } })
		]);
		expect(planImport(file, null, LIMITS, MODELS).operations[0]?.issues).toEqual([
			{ path: 'operations[0].limits.max_text_chars', code: 'limit_above_global' },
			{ path: 'operations[0].limits.max_image_mb', code: 'limit_above_global' }
		]);
	});

	it('más operaciones que el máximo: error del plan y sin confirmar', () => {
		const plan = planImport(
			fileOf([operation('a'), operation('b')]),
			null,
			{ ...LIMITS, maxOperations: 1 },
			MODELS
		);
		expect(plan.errors).toEqual([{ path: 'operations', code: 'too_many_operations' }]);
		expect(plan.canConfirm).toBe(false);
	});

	it('catálogo de modelos vacío: avisa y no acepta modelos a ciegas', () => {
		const plan = planImport(fileOf([operation('a')]), null, LIMITS, new Set());
		expect(plan.errors).toEqual([{ path: '', code: 'catalog_unavailable' }]);
		expect(plan.canConfirm).toBe(false);
	});

	it('una operación activa exige modelo, salvo las de transcripción', () => {
		const sinModelo = fileOf([operation('a', { proposal: { max_cost_micro: 1 } })]);
		expect(planImport(sinModelo, null, LIMITS, MODELS).canConfirm).toBe(true);
		const decisions = { a: { ...ACTIVE, model: null } };
		expect(planImport(sinModelo, null, LIMITS, MODELS, decisions).operations[0]?.issues).toEqual([
			{ path: 'operations[0].proposal.model', code: 'active_needs_model' }
		]);
	});

	it('las decisiones del administrador sustituyen a las propuestas y se validan igual', () => {
		const file = fileOf([operation('a')]);
		const ok = planImport(file, null, LIMITS, MODELS, {
			a: { ...ACTIVE, model: 'modelo/dos', maxCostMicro: 900_000 }
		});
		expect(ok.operations[0]?.effective).toMatchObject({
			active: true,
			model: 'modelo/dos',
			maxCostMicro: 900_000
		});
		expect(ok.canConfirm).toBe(true);
		const mal = planImport(file, null, LIMITS, MODELS, {
			a: { ...ACTIVE, maxCostMicro: 999_999_999_999 }
		});
		expect(mal.canConfirm).toBe(false);
	});

	it('el respaldo no puede repetir el modelo principal elegido por el administrador', () => {
		const plan = planImport(fileOf([operation('a')]), null, LIMITS, MODELS, {
			a: { ...ACTIVE, model: 'modelo/uno', fallbackModels: ['modelo/uno'] }
		});
		expect(plan.operations[0]?.issues).toContainEqual({
			path: 'operations[0].proposal.fallback_models',
			code: 'fallback_repeats_model'
		});
	});
});

describe('modelos de voz (BE-FR-102/CA3, ADR 0014)', () => {
	const SPEECH_CONFIG = {
		provider: 'gemini',
		maxSpeakers: 2,
		maxTurnsPerRequest: 12,
		maxCharsPerRequest: 2_500,
		supportsSpeed: false,
		sampleRate: 24_000,
		languages: ['es']
	};
	const speech = (model: string | null, fallbacks: string[] = []) =>
		fileOf([
			operation('voz', {
				kind: 'speech',
				max_output_tokens: null,
				speech_config: SPEECH_CONFIG,
				proposal: { model, fallback_models: fallbacks, max_cost_micro: 1 }
			})
		]);

	it('acepta un modelo de voz de Gemini aunque no esté en el catálogo de OpenRouter', () => {
		const plan = planImport(speech('gemini-3.8-flash-lite-tts'), null, LIMITS, MODELS);

		expect(plan.operations[0]?.issues).toEqual([]);
		expect(plan.canConfirm).toBe(true);
	});

	it('quita el prefijo google/ de la propuesta y de lo que decide el administrador', () => {
		const file = speech('google/gemini-3.8-flash-tts');
		expect(planImport(file, null, LIMITS, MODELS).operations[0]?.effective.model).toBe(
			'gemini-3.8-flash-tts'
		);

		const decided = planImport(file, null, LIMITS, MODELS, {
			voz: { ...ACTIVE, model: 'google/gemini-3.8-flash-lite-tts' }
		});
		expect(decided.operations[0]?.effective.model).toBe('gemini-3.8-flash-lite-tts');
		expect(decided.canConfirm).toBe(true);
	});

	it('rechaza en voz un modelo que no es de voz, aunque esté en el catálogo', () => {
		const plan = planImport(speech('modelo/uno', ['modelo/dos']), null, LIMITS, MODELS);

		expect(plan.operations[0]?.issues).toEqual([
			{ path: 'operations[0].proposal.model', code: 'model_not_speech' },
			{ path: 'operations[0].proposal.fallback_models[0]', code: 'model_not_speech' }
		]);
		expect(plan.canConfirm).toBe(false);
	});

	it('detecta un respaldo que repite el principal escrito con prefijo', () => {
		const file = speech('gemini-3.8-flash-tts', ['google/gemini-3.8-flash-tts']);

		expect(planImport(file, null, LIMITS, MODELS).operations[0]?.issues).toEqual([
			{ path: 'operations[0].proposal.fallback_models', code: 'fallback_repeats_model' }
		]);
	});

	it('no necesita el catálogo de OpenRouter, pero el chat del mismo fichero sí', () => {
		const voice = speech('gemini-3.8-flash-tts');
		expect(planImport(voice, null, LIMITS, new Set()).canConfirm).toBe(true);

		const mixed = {
			...voice,
			operations: [...voice.operations, ...fileOf([operation('a')]).operations]
		};
		expect(planImport(mixed, null, LIMITS, new Set()).errors).toEqual([
			{ path: '', code: 'catalog_unavailable' }
		]);
	});

	it('sin modelo se puede importar inactiva, y activa lo exige', () => {
		expect(planImport(speech(null), null, LIMITS, MODELS).canConfirm).toBe(true);
		expect(
			planImport(speech(null), null, LIMITS, MODELS, { voz: { ...ACTIVE, model: null } })
				.operations[0]?.issues
		).toEqual([{ path: 'operations[0].proposal.model', code: 'active_needs_model' }]);
	});

	it('proponer modelo para una operación guardada sin él es una diferencia', () => {
		const stored = currentApp([currentOperation('voz', { kind: 'speech', model: null })]);

		expect(
			planImport(speech('gemini-3.8-flash-tts'), stored, LIMITS, MODELS).operations[0]?.differences
		).toContain('proposal.model');
	});

	it('el prefijo google/ no cuenta como diferencia con lo guardado; otro modelo, sí', () => {
		const stored = currentApp([
			currentOperation('voz', { kind: 'speech', model: 'google/gemini-3.8-flash-tts' })
		]);
		const differences = (model: string) =>
			planImport(speech(model), stored, LIMITS, MODELS).operations[0]?.differences;

		expect(differences('gemini-3.8-flash-tts')).not.toContain('proposal.model');
		expect(differences('gemini-3.8-flash-lite-tts')).toContain('proposal.model');
	});
});
