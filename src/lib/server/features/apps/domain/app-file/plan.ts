// Plan de importación (spec 005): compara el fichero con el estado actual y dice qué se añade, qué ya existe y qué impide
// confirmar. Puro: sin I/O. Nunca modifica lo existente: una clave que ya está solo produce diferencias informativas.
import { isSpeechModel, modelNameOf } from '../operation-model';
import type { AppFile, AppFileOperation, FileIssue } from './format';

const MIN_MARGIN_PPM = 1_000_000;
const DEFAULT_TEMPERATURE_MILLI = 700;

/** Límites con los que se valida la importación: ajustes `app_import_*` y los topes globales de entrada (`config.ts`). */
export interface ImportLimits {
	readonly maxOperations: number;
	readonly maxOperationCostMicro: number;
	readonly maxMarginPpm: number;
	readonly maxTextChars: number;
	readonly maxImageMb: number;
}

/** Operación ya guardada, con los campos que se comparan con el fichero (importes en números enteros planos). */
export interface CurrentOperation {
	readonly key: string;
	readonly name: string;
	readonly kind: string;
	readonly mode: string;
	readonly temperatureMilli: number;
	readonly maxOutputTokens: number | null;
	readonly reasoningEffort: string | null;
	readonly timeoutMs: number;
	readonly capabilities: unknown;
	readonly limits: unknown;
	readonly groupLabel: string | null;
	readonly model: string | null;
	readonly fallbackModels: readonly string[];
	readonly maxCostMicro: number;
	readonly marginOverridePpm: number | null;
}

/** App ya guardada con sus operaciones; `null` en `planImport` significa que la app no existe. */
export interface CurrentApp {
	readonly name: string;
	readonly description: string;
	readonly clientTypes: readonly string[];
	readonly allowedOrigins: readonly string[];
	readonly links: unknown;
	readonly minAppVersion: string | null;
	readonly recommendedAppVersion: string | null;
	readonly enforceVersion: boolean;
	readonly supportEmail: string | null;
	readonly syncSchema: unknown;
	readonly operations: readonly CurrentOperation[];
}

/** Valores de una operación nueva: lo que propone el fichero, o lo que decide el administrador en la vista previa. */
export interface OperationDecision {
	readonly active: boolean;
	readonly model: string | null;
	readonly fallbackModels: readonly string[];
	readonly maxCostMicro: number | null;
	readonly marginPpm: number | null;
	readonly estimatedMaxCostMicroUsd: number | null;
	/** Modelos de la configuración de transcripción; `null` conserva el del fichero. */
	readonly primaryModel: string | null;
	readonly backupModel: string | null;
}

export interface PlannedOperation {
	/** Posición en `operations` del fichero (para las rutas de los problemas). */
	readonly index: number;
	readonly key: string;
	readonly name: string;
	readonly kind: string;
	readonly status: 'add' | 'exists';
	/** Campos del fichero que difieren de lo guardado (solo informativo y solo en las que ya existen). */
	readonly differences: readonly string[];
	readonly effective: OperationDecision;
	readonly issues: readonly FileIssue[];
}

export interface ImportPlan {
	readonly app: {
		readonly exists: boolean;
		readonly slug: string;
		readonly differences: readonly string[];
	};
	readonly sync: { readonly differs: boolean };
	readonly operations: readonly PlannedOperation[];
	readonly errors: readonly FileIssue[];
	readonly nothingToAdd: boolean;
	readonly canConfirm: boolean;
}

/** JSON con las claves ordenadas, para comparar estructuras sin que cuente el orden. */
function canonical(value: unknown): string {
	if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
	if (value !== null && typeof value === 'object') {
		const entries = Object.entries(value).sort(([a], [b]) => a.localeCompare(b));
		return `{${entries.map(([key, item]) => `${JSON.stringify(key)}:${canonical(item)}`).join(',')}}`;
	}
	// `undefined` no tiene JSON: `JSON.stringify` devuelve `undefined` y dos ausentes siguen comparándose como iguales.
	return JSON.stringify(value);
}

function same(a: unknown, b: unknown): boolean {
	return canonical(a) === canonical(b);
}

function appDifferences(file: AppFile['app'], current: CurrentApp): string[] {
	const differences: string[] = [];
	const check = (field: string, fileValue: unknown, currentValue: unknown): void => {
		if (!same(fileValue, currentValue)) differences.push(field);
	};
	check('name', file.name, current.name);
	check('description', file.description, current.description);
	check('client_types', file.client_types, current.clientTypes);
	check('allowed_origins', file.allowed_origins, current.allowedOrigins);
	check('links', file.links, current.links);
	check('min_app_version', file.min_app_version ?? null, current.minAppVersion);
	check(
		'recommended_app_version',
		file.recommended_app_version ?? null,
		current.recommendedAppVersion
	);
	check('enforce_version', file.enforce_version ?? false, current.enforceVersion);
	check('support_email', file.support_email ?? null, current.supportEmail);
	return differences;
}

function operationDifferences(operation: AppFileOperation, current: CurrentOperation): string[] {
	const differences: string[] = [];
	const check = (field: string, fileValue: unknown, currentValue: unknown): void => {
		if (!same(fileValue, currentValue)) differences.push(field);
	};
	check('name', operation.name, current.name);
	check('kind', operation.kind, current.kind);
	check('mode', operation.mode, current.mode);
	check(
		'temperature_milli',
		operation.temperature_milli ?? DEFAULT_TEMPERATURE_MILLI,
		current.temperatureMilli
	);
	check('max_output_tokens', operation.max_output_tokens ?? null, current.maxOutputTokens);
	check('reasoning_effort', operation.reasoning_effort ?? null, current.reasoningEffort);
	check('timeout_ms', operation.timeout_ms, current.timeoutMs);
	check('capabilities', operation.capabilities, current.capabilities);
	check('limits', operation.limits, current.limits);
	check('group_label', operation.group_label ?? null, current.groupLabel);
	const proposal = operation.proposal;
	// En voz, el prefijo `google/` no cuenta: el mismo modelo pudo guardarse con él o sin él.
	const named = (model: string): string => modelNameOf(operation.kind, model);
	if (proposal?.model !== undefined && proposal.model !== null)
		check(
			'proposal.model',
			named(proposal.model),
			current.model === null ? null : named(current.model)
		);
	if (proposal?.fallback_models !== undefined)
		check(
			'proposal.fallback_models',
			proposal.fallback_models.map(named),
			current.fallbackModels.map(named)
		);
	if (proposal?.max_cost_micro !== undefined && proposal.max_cost_micro !== null)
		check('proposal.max_cost_micro', proposal.max_cost_micro, current.maxCostMicro);
	if (proposal?.margin_ppm !== undefined && proposal.margin_ppm !== null)
		check('proposal.margin_ppm', proposal.margin_ppm, current.marginOverridePpm);
	return differences;
}

/** Valores efectivos de una operación nueva: la decisión del administrador sobre la propuesta del fichero. */
function effectiveOf(
	operation: AppFileOperation,
	decision: OperationDecision | undefined
): OperationDecision {
	const proposal = operation.proposal;
	const transcription = operation.transcription_config ?? null;
	const model = decision ? decision.model : (proposal?.model ?? null);
	const fallbackModels = decision ? decision.fallbackModels : (proposal?.fallback_models ?? []);
	return {
		active: decision?.active ?? false,
		model: model === null ? null : modelNameOf(operation.kind, model),
		fallbackModels: fallbackModels.map((fallback) => modelNameOf(operation.kind, fallback)),
		maxCostMicro: decision ? decision.maxCostMicro : (proposal?.max_cost_micro ?? null),
		marginPpm: decision ? decision.marginPpm : (proposal?.margin_ppm ?? null),
		estimatedMaxCostMicroUsd: decision
			? decision.estimatedMaxCostMicroUsd
			: (proposal?.estimated_max_cost_micro_usd ?? null),
		primaryModel: decision?.primaryModel ?? transcription?.primary.model ?? null,
		backupModel: decision?.backupModel ?? transcription?.backup?.model ?? null
	};
}

/** Modelos que hay que buscar en el catálogo de OpenRouter. Los de voz no están en él: van directos a Google (ADR 0014). */
function catalogModelsOf(kind: string, effective: OperationDecision): string[] {
	if (kind === 'speech') return [];
	return [
		...(effective.model === null ? [] : [effective.model]),
		...effective.fallbackModels,
		...(effective.primaryModel === null ? [] : [effective.primaryModel]),
		...(effective.backupModel === null ? [] : [effective.backupModel])
	];
}

function issuesOfNewOperation(
	operation: AppFileOperation,
	index: number,
	effective: OperationDecision,
	limits: ImportLimits,
	knownModels: ReadonlySet<string>
): FileIssue[] {
	const issues: FileIssue[] = [];
	const base = `operations[${String(index)}]`;
	const issue = (path: string, code: string): void => {
		issues.push({ path: `${base}.${path}`, code });
	};
	const catalogAvailable = knownModels.size > 0;
	const modelIssue = (model: string): string | null => {
		if (operation.kind === 'speech') return isSpeechModel(model) ? null : 'model_not_speech';
		return catalogAvailable && !knownModels.has(model) ? 'model_unknown' : null;
	};

	const mainIssue = effective.model === null ? null : modelIssue(effective.model);
	if (mainIssue !== null) issue('proposal.model', mainIssue);
	effective.fallbackModels.forEach((model, position) => {
		const code = modelIssue(model);
		if (code !== null) issue(`proposal.fallback_models[${String(position)}]`, code);
	});
	if (effective.model !== null && effective.fallbackModels.includes(effective.model))
		issue('proposal.fallback_models', 'fallback_repeats_model');
	if (catalogAvailable && operation.transcription_config) {
		if (effective.primaryModel !== null && !knownModels.has(effective.primaryModel))
			issue('transcription_config.primary.model', 'model_unknown');
		if (effective.backupModel !== null && !knownModels.has(effective.backupModel))
			issue('transcription_config.backup.model', 'model_unknown');
	}

	const cost = effective.maxCostMicro;
	if (cost === null || !Number.isSafeInteger(cost) || cost <= 0)
		issue('proposal.max_cost_micro', 'cost_required');
	else if (cost > limits.maxOperationCostMicro) issue('proposal.max_cost_micro', 'cost_above_max');

	const margin = effective.marginPpm;
	if (margin !== null) {
		if (!Number.isSafeInteger(margin) || margin < MIN_MARGIN_PPM)
			issue('proposal.margin_ppm', 'margin_below_min');
		else if (margin > limits.maxMarginPpm) issue('proposal.margin_ppm', 'margin_above_max');
	}

	const textChars = operation.limits.max_text_chars;
	if (textChars !== undefined && textChars > limits.maxTextChars)
		issue('limits.max_text_chars', 'limit_above_global');
	const imageMb = operation.limits.max_image_mb;
	if (imageMb !== undefined && imageMb > limits.maxImageMb)
		issue('limits.max_image_mb', 'limit_above_global');

	if (effective.active && operation.kind !== 'transcription' && effective.model === null)
		issue('proposal.model', 'active_needs_model');
	return issues;
}

/**
 * Plan de importación. `decisions` (por clave) son los valores que el administrador fija en la vista previa; sin ellas, rige la
 * propuesta del fichero y ninguna operación queda activa. Solo se validan las operaciones que se van a añadir.
 */
export function planImport(
	file: AppFile,
	current: CurrentApp | null,
	limits: ImportLimits,
	knownModels: ReadonlySet<string>,
	decisions: Readonly<Record<string, OperationDecision>> = {}
): ImportPlan {
	const existing = new Map(
		(current?.operations ?? []).map((operation) => [operation.key, operation])
	);
	const operations: PlannedOperation[] = file.operations.map((operation, index) => {
		const stored = existing.get(operation.key);
		if (stored !== undefined) {
			return {
				index,
				key: operation.key,
				name: operation.name,
				kind: operation.kind,
				status: 'exists',
				differences: operationDifferences(operation, stored),
				effective: effectiveOf(operation, undefined),
				issues: []
			};
		}
		const effective = effectiveOf(operation, decisions[operation.key]);
		return {
			index,
			key: operation.key,
			name: operation.name,
			kind: operation.kind,
			status: 'add',
			differences: [],
			effective,
			issues: issuesOfNewOperation(operation, index, effective, limits, knownModels)
		};
	});

	const errors: FileIssue[] = [];
	if (file.operations.length > limits.maxOperations)
		errors.push({ path: 'operations', code: 'too_many_operations' });
	const added = operations.filter((operation) => operation.status === 'add');
	if (
		knownModels.size === 0 &&
		added.some((operation) => catalogModelsOf(operation.kind, operation.effective).length > 0)
	)
		errors.push({ path: '', code: 'catalog_unavailable' });

	const nothingToAdd = current !== null && added.length === 0;
	const blocked = errors.length > 0 || added.some((operation) => operation.issues.length > 0);
	return {
		app: {
			exists: current !== null,
			slug: file.app.slug,
			differences: current === null ? [] : appDifferences(file.app, current)
		},
		sync: { differs: current !== null && !same(file.sync_schema, current.syncSchema) },
		operations,
		errors,
		nothingToAdd,
		canConfirm: !blocked && !nothingToAdd
	};
}
