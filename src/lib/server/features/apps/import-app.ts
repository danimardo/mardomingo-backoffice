// Importación de apps por fichero (spec 005). Lee el estado actual, planifica con `planImport` (puro) y escribe de forma atómica:
// una sola transacción con la app (si es nueva), sus operaciones nuevas y UNA entrada de auditoría con el motivo del administrador.
// Nunca modifica ni borra filas existentes. Todo el trabajo es síncrono: entre leer y escribir no puede colarse otra petición.
import { immediateTransaction } from '$lib/server/db/tx';
import { recordEntry } from '$lib/server/features/audit';
import { AppError } from '$lib/server/shared/errors';
import { requireReason } from '$lib/server/shared/reason';
import type { AppFile, AppFileOperation, FileIssue } from './domain/app-file/format';
import {
	planImport,
	type CurrentApp,
	type ImportLimits,
	type ImportPlan,
	type OperationDecision
} from './domain/app-file/plan';
import { listOperations, readAppBySlug, type AppRow } from './repository';
import {
	prepareNewApp,
	prepareNewOperation,
	writeNewApp,
	writeNewOperation,
	type AppsDeps,
	type NewApp,
	type NewOperation
} from './service';

export interface PreviewInput {
	readonly file: AppFile;
	/** Decisiones del administrador por clave de operación; sin ellas rige la propuesta del fichero (todo inactivo). */
	readonly decisions?: Readonly<Record<string, OperationDecision>>;
	readonly limits: ImportLimits;
	/** Catálogo de modelos conocidos: lo calcula la ruta con `ai` y llega por parámetro (`apps` no importa `ai`). */
	readonly knownModels: ReadonlySet<string>;
}

export interface ImportInput extends PreviewInput {
	/** Motivo del administrador, de 1 a 500 caracteres tras recortar (BE-FR-55). */
	readonly reason: string;
}

export interface ImportResult {
	readonly appId: string;
	readonly appSlug: string;
	readonly created: boolean;
	/** Claves de las operaciones creadas, en el orden del fichero. */
	readonly added: readonly string[];
	readonly entryId: string;
}

function currentOf(
	deps: AppsDeps,
	slug: string
): { readonly row: AppRow; readonly current: CurrentApp } | undefined {
	const row = readAppBySlug(deps.db, deps.logger, slug);
	if (row === undefined) return undefined;
	const operations = listOperations(deps.db, deps.logger, row.id).map((operation) => ({
		key: operation.key,
		name: operation.name,
		kind: operation.kind,
		mode: operation.mode,
		temperatureMilli: operation.temperatureMilli,
		maxOutputTokens: operation.maxOutputTokens,
		reasoningEffort: operation.reasoningEffort,
		timeoutMs: operation.timeoutMs,
		capabilities: operation.capabilities,
		limits: operation.limits,
		groupLabel: operation.groupLabel,
		model: operation.model,
		fallbackModels: operation.fallbackModels,
		maxCostMicro: operation.maxCostMicro,
		marginOverridePpm: operation.marginOverridePpm
	}));
	return {
		row,
		current: {
			name: row.name,
			description: row.description,
			clientTypes: row.clientTypes,
			allowedOrigins: row.allowedOrigins,
			links: row.links,
			minAppVersion: row.minAppVersion,
			recommendedAppVersion: row.recommendedAppVersion,
			enforceVersion: row.enforceVersion,
			supportEmail: row.supportEmail,
			syncSchema: row.syncSchema,
			operations
		}
	};
}

/** Todas las incidencias que impiden confirmar, con su ruta (las del plan y las de cada operación nueva). */
export function planIssuesOf(plan: ImportPlan): FileIssue[] {
	return [...plan.errors, ...plan.operations.flatMap((operation) => operation.issues)];
}

/** Planifica la importación contra el estado actual sin escribir ni registrar nada. */
export function planFor(deps: AppsDeps, input: PreviewInput): ImportPlan {
	const stored = currentOf(deps, input.file.app.slug);
	return planImport(
		input.file,
		stored?.current ?? null,
		input.limits,
		input.knownModels,
		input.decisions ?? {}
	);
}

/** Vista previa: planifica sin escribir nada y emite `apps.import.previewed` con recuentos. */
export function previewImport(deps: AppsDeps, input: PreviewInput): ImportPlan {
	const plan = planFor(deps, input);
	deps.logger.emit('apps.import.previewed', {
		appSlug: input.file.app.slug,
		operations: plan.operations.length,
		newOperations: plan.operations.filter((operation) => operation.status === 'add').length
	});
	return plan;
}

function newAppOf(file: AppFile['app'], syncSchema: AppFile['sync_schema']): NewApp {
	return {
		slug: file.slug,
		name: file.name,
		description: file.description,
		clientTypes: file.client_types,
		links: file.links,
		syncSchema,
		allowedOrigins: file.allowed_origins,
		minAppVersion: file.min_app_version ?? null,
		recommendedAppVersion: file.recommended_app_version ?? null,
		enforceVersion: file.enforce_version ?? false,
		supportEmail: file.support_email ?? null
	};
}

/** Configuración de transcripción con los modelos que decidió el administrador. */
function transcriptionOf(operation: AppFileOperation, decision: OperationDecision) {
	const config = operation.transcription_config ?? null;
	if (config === null) return null;
	return {
		...config,
		primary: { ...config.primary, model: decision.primaryModel ?? config.primary.model },
		backup:
			config.backup === null
				? null
				: { ...config.backup, model: decision.backupModel ?? config.backup.model }
	};
}

function newOperationOf(
	operation: AppFileOperation,
	decision: OperationDecision,
	reason: string
): NewOperation {
	return {
		key: operation.key,
		name: operation.name,
		kind: operation.kind,
		mode: 'libre',
		model: decision.model,
		fallbackModels: decision.fallbackModels,
		marginOverridePpm: decision.marginPpm,
		...(operation.temperature_milli === undefined
			? {}
			: { temperatureMilli: operation.temperature_milli }),
		maxOutputTokens: operation.max_output_tokens ?? null,
		reasoningEffort: operation.reasoning_effort ?? null,
		// El plan ya comprobó que el tope existe y es positivo; `NewOperation` lo exige como número.
		maxCostMicro: decision.maxCostMicro ?? 0,
		estimatedMaxCostMicroUsd: decision.estimatedMaxCostMicroUsd,
		timeoutMs: operation.timeout_ms,
		capabilities: operation.capabilities,
		limits: operation.limits,
		transcriptionConfig: transcriptionOf(operation, decision),
		speechConfig: operation.speech_config ?? null,
		groupLabel: operation.group_label ?? null,
		active: decision.active,
		reason
	};
}

/**
 * Importa el fichero en una sola transacción (IM-FR-09 a IM-FR-16, IM-FR-31). Revalida todo desde cero con los valores del
 * administrador: lo que llegue del formulario no se da por bueno. Si hay incidencias, o no hay nada que añadir, no escribe nada y
 * lanza `VALIDATION_ERROR` con `details.issues` y `details.nothingToAdd`.
 */
export function importApp(deps: AppsDeps, actorId: string, input: ImportInput): ImportResult {
	const reason = requireReason(input.reason);
	const stored = currentOf(deps, input.file.app.slug);
	const decisions = input.decisions ?? {};
	const plan = planImport(
		input.file,
		stored?.current ?? null,
		input.limits,
		input.knownModels,
		decisions
	);
	if (!plan.canConfirm) {
		throw new AppError('VALIDATION_ERROR', {
			field: 'import',
			issues: planIssuesOf(plan),
			nothingToAdd: plan.nothingToAdd
		});
	}

	const preparedApp =
		stored === undefined
			? prepareNewApp(deps, newAppOf(input.file.app, input.file.sync_schema))
			: undefined;
	const appId = stored?.row.id ?? preparedApp?.id ?? '';
	const additions = plan.operations
		.filter((planned) => planned.status === 'add')
		.map((planned) => {
			const operation = input.file.operations[planned.index];
			if (operation === undefined) throw new AppError('VALIDATION_ERROR', { field: 'import' });
			return {
				key: planned.key,
				prepared: prepareNewOperation(
					deps,
					appId,
					newOperationOf(operation, planned.effective, reason)
				)
			};
		});

	const created = preparedApp !== undefined;
	const added = additions.map((addition) => addition.key);
	const entryId = immediateTransaction(deps.db, (tx) => {
		if (preparedApp !== undefined) writeNewApp(tx, preparedApp);
		for (const addition of additions) writeNewOperation(tx, addition.prepared);
		return recordEntry(
			tx,
			{
				adminId: actorId,
				action: 'apps.import',
				entity: 'app',
				entityId: appId,
				before: null,
				after: { slug: input.file.app.slug, created, operations: added },
				reason
			},
			{ clock: deps.clock, ids: deps.ids, logger: deps.logger }
		);
	});
	deps.logger.emit('apps.import.confirmed', {
		appSlug: input.file.app.slug,
		created,
		added: added.length
	});
	return { appId, appSlug: input.file.app.slug, created, added, entryId };
}
