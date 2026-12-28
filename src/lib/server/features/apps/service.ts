// Servicio de `apps` (BE-FR-61, 62, 31). La configuración se resuelve con la herencia global → app → operación; cada
// cambio se valida antes de guardarse y se audita en la misma transacción `BEGIN IMMEDIATE` (BE-FR-55). Las lecturas
// usan `db`: dentro de una transacción de better-sqlite3 (una sola conexión) ya ven los cambios de la transacción.
import type { ReasoningEffort } from './domain/reasoning';
import { asc, eq, inArray } from 'drizzle-orm';
import type { Clock } from '$lib/server/adapters/clock/clock';
import type { Db } from '$lib/server/db/client';
import { immediateTransaction, type Tx } from '$lib/server/db/tx';
import { recordEntry } from '$lib/server/features/audit';
import type { Logger } from '$lib/server/logging/logger';
import { AppError } from '$lib/server/shared/errors';
import { requireReason } from '$lib/server/shared/reason';
import type { IdGenerator } from '$lib/server/shared/ids';
import { toMicro, toMicroUsd, toPpm } from '$lib/shared/money';
import { cachedSettings, invalidateSettings, storeSettings } from './config.cache';
import { appOperations, apps } from './schema';
import {
	CHAT_RETRY_WAITS_MS,
	minHoldTtlSeconds,
	operationTotalMs
} from './domain/operation-timing';
import { isVisible } from './domain/announcements';
import { isValidSlug } from './domain/slug';
import {
	operationRuleIssues,
	overrideCeilingIssues,
	resolveAppSettings,
	resolveMarginPpm,
	resolveOperationLimits,
	type AppSettings,
	type CeilingConflict,
	type CeilingKey,
	type GlobalNumbers
} from './config';
import {
	AllowedOrigins,
	AppLinks,
	Capabilities,
	ClientTypes,
	FallbackModels,
	OperationLimits,
	OVERRIDABLE_CEILINGS,
	PromptTemplateBody,
	SETTING_SCHEMAS,
	SettingsOverrides,
	SpeechConfig,
	SyncSchema,
	TranscriptionConfig,
	isSettingKey,
	parseAdminSettingValue,
	type ResponseFormat,
	type SettingKey,
	type SettingValue,
	type TemplateMessages,
	type TemplateTools,
	type TemplateVariables
} from './json-schemas';
import {
	insertApp,
	insertOperation,
	insertTemplate,
	latestTemplateVersion,
	readApp,
	readCurrentTemplate,
	listApps,
	listAnnouncementCandidates,
	listOperations,
	readAppById,
	readAppBySlug,
	readAppUpdatedAt,
	readOperation,
	readOperationById,
	readSettings,
	readSettingValue,
	updateOverrides,
	upsertSetting,
	type AppInsert,
	type OperationInsert,
	type OperationRow
} from './repository';
import { readTranslations } from './translations';
import { AppTranslations, OperationTranslations } from '$lib/schemas/common/translations';
import type { Locale } from '$lib/shared/locale';
import { translatedField } from '$lib/shared/translations';
import type { OperationKind } from './defaults';

export interface AppsDeps {
	readonly db: Db;
	readonly logger: Logger;
	readonly clock: Clock;
	readonly ids: IdGenerator;
}

/** Valor que sustituye a una dirección de email en la auditoría (3.7: nunca emails). */
const REDACTED = '[redactado]';

/** Un importe de entrada es un entero seguro no negativo (lo que admiten las columnas de importe). */
function isSafeNonNegative(value: number): boolean {
	return Number.isSafeInteger(value) && value >= 0;
}

/** Convierte un importe opcional a su marca; ausente = nulo. */
function optionalAmount<T>(
	value: number | null | undefined,
	convert: (amount: number) => T
): T | null {
	return value === undefined || value === null ? null : convert(value);
}

/** Un parámetro global con tope: ninguna sobrescritura de app puede quedar por encima de él (D06 = R01, D07 = R02). */
function isCeilingKey(key: SettingKey): key is CeilingKey {
	return OVERRIDABLE_CEILINGS.some((ceiling) => ceiling === key);
}

export interface EffectiveOperation {
	readonly key: string;
	readonly kind: OperationKind;
	readonly model: string | null;
	readonly fallbackModels: readonly string[];
	readonly marginPpm: number;
	readonly limits: { readonly max_text_chars: number; readonly max_image_mb: number };
	readonly timeoutMs: number;
	readonly maxCostMicro: number;
	readonly maxOutputTokens: number | null;
}

export interface EffectiveConfig {
	readonly appId: string;
	readonly settings: AppSettings;
	readonly operation: EffectiveOperation | null;
}

/** Lee un parámetro numérico global; si falta o no es numérico, es un error interno (el _seed_ lo siembra). */
function globalNumber(values: ReadonlyMap<SettingKey, SettingValue>, key: SettingKey): number {
	const value = values.get(key);
	if (typeof value !== 'number')
		throw new AppError('INTERNAL_ERROR', { reason: 'settings_missing' });
	return value;
}

function globalNumbers(values: ReadonlyMap<SettingKey, SettingValue>): GlobalNumbers {
	return {
		ai_requests_per_minute: globalNumber(values, 'ai_requests_per_minute'),
		max_concurrent_transcriptions: globalNumber(values, 'max_concurrent_transcriptions'),
		max_audio_seconds: globalNumber(values, 'max_audio_seconds'),
		audio_duration_tolerance_seconds: globalNumber(values, 'audio_duration_tolerance_seconds'),
		max_audio_mb: globalNumber(values, 'max_audio_mb'),
		max_text_chars: globalNumber(values, 'max_text_chars'),
		max_image_mb: globalNumber(values, 'max_image_mb'),
		max_sync_doc_kb: globalNumber(values, 'max_sync_doc_kb')
	};
}

/** Parámetros globales, desde la caché o desde la BD (y entonces se guardan en caché). */
function loadSettings(deps: AppsDeps): ReadonlyMap<SettingKey, SettingValue> {
	const cached = cachedSettings(deps.db);
	if (cached !== undefined) return cached;
	const values = readSettings(deps.db, deps.logger);
	storeSettings(deps.db, values);
	return values;
}

/** Configuración efectiva de una app, y de una operación si se indica (BE-FR-61 CA2). */
/** Acceso de una app para `protections`: versiones, mantenimiento propio y el global (FR-073, FR-074, T191). */
export interface AppAccess {
	readonly enforceVersion: boolean;
	readonly minAppVersion: string | null;
	readonly recommendedAppVersion: string | null;
	readonly maintenance: { readonly active: boolean; readonly message: string };
	/** Traducciones del mensaje de la app: las usa el texto del error `MAINTENANCE` (spec 007, ID-FR-021). */
	readonly translations: AppTranslations;
	readonly globalMaintenance: { readonly active: boolean; readonly message: string };
}

/** Lee lo necesario para decidir el acceso de una petición a la app; `undefined` si la app no existe. */
export function appAccessOf(deps: AppsDeps, appId: string): AppAccess | undefined {
	const app = readApp(deps.db, deps.logger, appId);
	if (app === undefined) return undefined;
	const global = SETTING_SCHEMAS.maintenance.safeParse(getSetting(deps, 'maintenance'));
	if (!global.success) throw new AppError('INTERNAL_ERROR', { reason: 'settings_missing' });
	return {
		enforceVersion: app.enforceVersion,
		minAppVersion: app.minAppVersion,
		recommendedAppVersion: app.recommendedAppVersion,
		maintenance: { active: app.maintenanceActive, message: app.maintenanceMessage },
		translations: readTranslations(AppTranslations, app.translations, 'apps', deps.logger),
		globalMaintenance: global.data
	};
}

/** Mayor `max_audio_mb` efectivo entre el global y las apps: el límite del cuerpo debe cubrirlo (FR-070, T185). */
export function largestAudioMbOf(deps: AppsDeps): number {
	const global = getSetting(deps, 'max_audio_mb');
	if (typeof global !== 'number')
		throw new AppError('INTERNAL_ERROR', { reason: 'settings_missing' });
	return listApps(deps.db, deps.logger).reduce(
		(largest, app) => Math.max(largest, app.settingsOverrides.max_audio_mb ?? global),
		global
	);
}

/** Plantilla vigente tal como la usa `ai` para renderizar una petición (3.3, 3.5). */
export interface ChatTemplate {
	readonly id: string;
	readonly version: number;
	readonly messages: TemplateMessages;
	readonly variables: TemplateVariables;
	readonly responseFormat: ResponseFormat | null;
	readonly tools: TemplateTools | null;
}

/** Operación completa para atender una petición de chat: campos de la operación y su plantilla vigente si es `plantilla`. */
export interface ChatOperation {
	readonly id: string;
	readonly appId: string;
	readonly key: string;
	readonly kind: OperationKind;
	readonly mode: 'libre' | 'plantilla';
	readonly active: boolean;
	readonly model: string | null;
	readonly fallbackModels: readonly string[];
	readonly preferredProvider: string | null;
	readonly temperatureMilli: number;
	readonly reasoningEffort: ReasoningEffort | null;
	readonly maxOutputTokens: number | null;
	readonly maxCostMicro: number;
	readonly estimatedMaxCostMicroUsd: number | null;
	readonly timeoutMs: number;
	readonly capabilities: Capabilities;
	readonly limits: OperationLimits;
	/** Configuración de transcripción (principal, respaldo y reintentos); `null` en las demás operaciones. */
	readonly transcription: TranscriptionConfig | null;
	/** Capacidades y proveedor de una operación de voz; `null` en las demás. */
	readonly speech: SpeechConfig | null;
	readonly template: ChatTemplate | null;
}

/** Lee la operación de una app para atender una petición; `undefined` si la clave no existe en esa app. */
export function chatOperationOf(
	deps: AppsDeps,
	appId: string,
	key: string
): ChatOperation | undefined {
	const row = readOperation(deps.db, deps.logger, appId, key);
	if (row === undefined) return undefined;
	const templateRow =
		row.mode === 'plantilla' ? readCurrentTemplate(deps.db, deps.logger, row.id) : undefined;
	const template: ChatTemplate | null =
		templateRow === undefined
			? null
			: {
					id: templateRow.id,
					version: templateRow.version,
					messages: templateRow.messages,
					variables: templateRow.variables,
					responseFormat: templateRow.responseFormat ?? null,
					tools: templateRow.tools ?? null
				};
	return {
		id: row.id,
		appId: row.appId,
		key: row.key,
		kind: row.kind,
		mode: row.mode,
		active: row.active,
		model: row.model,
		fallbackModels: row.fallbackModels,
		preferredProvider: row.preferredProvider,
		temperatureMilli: row.temperatureMilli,
		reasoningEffort: row.reasoningEffort,
		maxOutputTokens: row.maxOutputTokens,
		maxCostMicro: row.maxCostMicro,
		estimatedMaxCostMicroUsd: row.estimatedMaxCostMicroUsd,
		timeoutMs: row.timeoutMs,
		capabilities: row.capabilities,
		limits: row.limits,
		transcription: row.transcriptionConfig ?? null,
		speech: row.speechConfig ?? null,
		template
	};
}

export function getEffectiveConfig(
	deps: AppsDeps,
	input: { readonly appId: string; readonly operationKey?: string }
): EffectiveConfig {
	const app = readApp(deps.db, deps.logger, input.appId);
	if (app === undefined) throw new AppError('UNKNOWN_APP', { field: 'app' });

	const values = loadSettings(deps);
	const globals = globalNumbers(values);
	const settings = resolveAppSettings(globals, app.settingsOverrides);
	if (input.operationKey === undefined) return { appId: app.id, settings, operation: null };

	const operation = readOperation(deps.db, deps.logger, app.id, input.operationKey);
	// BE-FR-31: solo las operaciones activas se atienden; cualquier otra es una petición no válida.
	if (operation === undefined || !operation.active) {
		throw new AppError('VALIDATION_ERROR', { field: 'operation' });
	}
	const marginGlobal = globalNumber(values, 'margin_global');
	return {
		appId: app.id,
		settings,
		operation: {
			key: operation.key,
			kind: operation.kind,
			model: operation.model,
			fallbackModels: operation.fallbackModels,
			marginPpm: resolveMarginPpm(marginGlobal, operation.marginOverridePpm),
			limits: resolveOperationLimits(settings, operation.limits),
			timeoutMs: operation.timeoutMs,
			maxCostMicro: operation.maxCostMicro,
			maxOutputTokens: operation.maxOutputTokens
		}
	};
}

/** Un error de restricción de SQLite (`CHECK`, `UNIQUE`, `FOREIGN KEY`) es una entrada no válida, no un fallo. */
function isConstraintError(error: unknown): boolean {
	return (
		error instanceof Error &&
		'code' in error &&
		typeof error.code === 'string' &&
		error.code.startsWith('SQLITE_CONSTRAINT')
	);
}

function snapshotOf(key: SettingKey, value: SettingValue | undefined): { value: unknown } | null {
	if (value === undefined) return null;
	return { value: key === 'support_email' ? REDACTED : value };
}

export interface UpdateSettingInput {
	readonly actorId: string;
	readonly key: string;
	readonly value: unknown;
	readonly reason: string;
}

/**
 * Cambia un parámetro global (BE-FR-61 CA1, CA4): valida tipo y rango, y audita valor anterior y nuevo. Devuelve el id de la
 * entrada de auditoría, para que W38 la enlace (UX-13; C-51).
 */
export function updateSetting(deps: AppsDeps, input: UpdateSettingInput): string {
	const reason = requireReason(input.reason);
	if (!isSettingKey(input.key)) throw new AppError('VALIDATION_ERROR', { field: 'key' });
	const key = input.key;
	const parsed = parseAdminSettingValue(key, input.value);
	if (!parsed.success) {
		deps.logger.emit('apps.settings.rejected', { key, scope: 'global', reason: 'validation' });
		throw new AppError('VALIDATION_ERROR', { field: 'value' });
	}
	const value = parsed.data;
	const now = deps.clock.now();

	const entryId = immediateTransaction(deps.db, (tx) => {
		const before = readSettingValue(deps.db, deps.logger, key);
		if (key === 'hold_ttl_seconds' && typeof value === 'number') {
			// C-14: una reserva que caduca antes del cobro deja de contar en el saldo disponible y en el freno global.
			const minSeconds = minHoldTtlSecondsOf(deps);
			if (value < minSeconds) {
				deps.logger.emit('apps.settings.rejected', { key, scope: 'global', reason: 'hold_ttl' });
				throw new AppError('VALIDATION_ERROR', { field: 'value', minSeconds });
			}
		}
		if (isCeilingKey(key) && typeof value === 'number') {
			// Un global no puede quedar por debajo de una sobrescritura ya concedida a una app (3.2). No se recorta nada en
			// silencio: se rechaza y se listan las apps y valores que lo impiden (D07 = R02).
			const conflicts: CeilingConflict[] = [];
			for (const app of listApps(deps.db, deps.logger)) {
				const override = app.settingsOverrides[key];
				if (override !== undefined && override > value) {
					conflicts.push({
						appId: app.id,
						appSlug: app.slug,
						appName: app.name,
						key,
						override,
						global: value
					});
				}
			}
			if (conflicts.length > 0) {
				deps.logger.emit('apps.settings.rejected', { key, scope: 'global', reason: 'ceiling' });
				throw new AppError('VALIDATION_ERROR', { field: 'value', conflicts });
			}
		}
		upsertSetting(tx, key, value, now);
		return recordEntry(
			tx,
			{
				adminId: input.actorId,
				action: 'apps.setting.update',
				entity: 'setting',
				entityId: key,
				before: snapshotOf(key, before),
				after: snapshotOf(key, value),
				reason
			},
			{ clock: deps.clock, ids: deps.ids, logger: deps.logger }
		);
	});
	invalidateSettings(deps.db);
	deps.logger.emit('apps.settings.updated', { key, scope: 'global' });
	return entryId;
}

export interface UpdateAppOverridesInput {
	readonly actorId: string;
	readonly appId: string;
	readonly overrides: unknown;
	readonly reason: string;
}

/** Cambia las sobrescrituras de una app (BE-FR-61 CA3): cada valor ≤ su global, y auditoría con la misma transacción. */
export function updateAppOverrides(deps: AppsDeps, input: UpdateAppOverridesInput): string {
	const reason = requireReason(input.reason);
	const parsed = SettingsOverrides.safeParse(input.overrides);
	if (!parsed.success) {
		deps.logger.emit('apps.settings.rejected', {
			key: 'settings_overrides',
			scope: 'app',
			reason: 'validation'
		});
		throw new AppError('VALIDATION_ERROR', { field: 'settings_overrides' });
	}
	const overrides = parsed.data;
	const now = deps.clock.now();

	const entryId = immediateTransaction(deps.db, (tx) => {
		const app = readApp(deps.db, deps.logger, input.appId);
		if (app === undefined) throw new AppError('UNKNOWN_APP', { field: 'app' });
		const globals = globalNumbers(loadSettings(deps));
		if (overrideCeilingIssues(overrides, globals).length > 0) {
			deps.logger.emit('apps.settings.rejected', {
				key: 'settings_overrides',
				scope: 'app',
				reason: 'ceiling'
			});
			throw new AppError('VALIDATION_ERROR', { field: 'settings_overrides' });
		}
		updateOverrides(tx, app.id, overrides, now);
		return recordEntry(
			tx,
			{
				adminId: input.actorId,
				action: 'apps.settings.update',
				entity: 'app',
				entityId: app.id,
				before: { settings_overrides: app.settingsOverrides },
				after: { settings_overrides: overrides },
				reason
			},
			{ clock: deps.clock, ids: deps.ids, logger: deps.logger }
		);
	});
	deps.logger.emit('apps.settings.updated', { key: 'settings_overrides', scope: 'app' });
	return entryId;
}

export interface SetAppMaintenanceInput {
	readonly actorId: string;
	readonly appId: string;
	readonly active: boolean;
	readonly message: string;
	readonly reason: string;
}

/** Mantenimiento de una app (BE-FR-47, BE-FR-52): la API responde 503 MAINTENANCE desde la siguiente petición. Audita en la misma
 * transacción; un mantenimiento activo exige un mensaje. */
export function setAppMaintenance(deps: AppsDeps, input: SetAppMaintenanceInput): string {
	const reason = requireReason(input.reason);
	const message = input.message.trim();
	if (message.length > 500 || (input.active && message === '')) {
		deps.logger.emit('apps.settings.rejected', {
			key: 'maintenance',
			scope: 'app',
			reason: 'validation'
		});
		throw new AppError('VALIDATION_ERROR', { field: 'maintenance' });
	}
	const now = deps.clock.now();
	const entryId = immediateTransaction(deps.db, (tx) => {
		const app = readApp(deps.db, deps.logger, input.appId);
		if (app === undefined) throw new AppError('UNKNOWN_APP', { field: 'app' });
		tx.update(apps)
			.set({ maintenanceActive: input.active, maintenanceMessage: message, updatedAt: now })
			.where(eq(apps.id, app.id))
			.run();
		return recordEntry(
			tx,
			{
				adminId: input.actorId,
				action: 'apps.maintenance.update',
				entity: 'app',
				entityId: app.id,
				before: { maintenance: { active: app.maintenanceActive, message: app.maintenanceMessage } },
				after: { maintenance: { active: input.active, message } },
				reason
			},
			{ clock: deps.clock, ids: deps.ids, logger: deps.logger }
		);
	});
	deps.logger.emit('apps.settings.updated', { key: 'maintenance', scope: 'app' });
	return entryId;
}

export interface UpdateAppDetailsInput {
	readonly actorId: string;
	readonly appId: string;
	readonly name: string;
	readonly description: string;
	readonly supportEmail: string | null;
	readonly postVerifyText: string | null;
	readonly links: unknown;
	readonly allowedOrigins: unknown;
	readonly syncSchema: unknown;
	readonly reason: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Datos editables de una app (W40, `guardarApp`). La auditoría no guarda el correo de soporte (regla de 3.7: nunca emails),
 * solo si está configurado;: nombre, descripción, soporte, texto tras la verificación, enlaces, orígenes CORS
 * y esquema de sincronización. Cada valor se valida con su esquema antes de tocar la fila; el cambio se audita en la misma transacción.
 */
export function updateAppDetails(deps: AppsDeps, input: UpdateAppDetailsInput): string {
	const reason = requireReason(input.reason);
	const name = input.name.trim();
	const description = input.description.trim();
	const support = input.supportEmail === null ? null : input.supportEmail.trim();
	const postVerify = input.postVerifyText === null ? null : input.postVerifyText.trim();
	const links = AppLinks.safeParse(input.links);
	const origins = AllowedOrigins.safeParse(input.allowedOrigins);
	const sync = SyncSchema.safeParse(input.syncSchema);
	const invalid =
		name === '' ||
		name.length > 100 ||
		description.length > 500 ||
		(support !== null && (support === '' ? false : !EMAIL_PATTERN.test(support))) ||
		(postVerify !== null && postVerify.length > 500) ||
		!links.success ||
		!origins.success ||
		!sync.success;
	if (invalid) throw new AppError('VALIDATION_ERROR', { field: 'app' });
	const now = deps.clock.now();
	const nextSupport = support === null || support === '' ? null : support;

	const entryId = immediateTransaction(deps.db, (tx) => {
		const app = readApp(deps.db, deps.logger, input.appId);
		if (app === undefined) throw new AppError('UNKNOWN_APP', { field: 'app' });
		tx.update(apps)
			.set({
				name,
				description,
				supportEmail: nextSupport,
				postVerifyText: postVerify === '' ? null : postVerify,
				links: links.data,
				allowedOrigins: origins.data,
				syncSchema: sync.data,
				updatedAt: now
			})
			.where(eq(apps.id, app.id))
			.run();
		return recordEntry(
			tx,
			{
				adminId: input.actorId,
				action: 'apps.app.update',
				entity: 'app',
				entityId: app.id,
				before: {
					name: app.name,
					support_configured: app.supportEmail !== null,
					allowed_origins: app.allowedOrigins
				},
				after: { name, support_configured: nextSupport !== null, allowed_origins: origins.data },
				reason
			},
			{ clock: deps.clock, ids: deps.ids, logger: deps.logger }
		);
	});
	deps.logger.emit('apps.settings.updated', { key: 'app_details', scope: 'app' });
	return entryId;
}

export interface UpdateAppVersionsInput {
	readonly actorId: string;
	readonly appId: string;
	readonly minAppVersion: string | null;
	readonly recommendedAppVersion: string | null;
	readonly enforceVersion: boolean;
	readonly reason: string;
}

/** Versión mínima, recomendada y si se exige (W40, `guardarVersiones`); mismo formato que la cabecera `X-App-Version` (contrato API). */
const VERSION_PATTERN = /^\d{1,4}\.\d{1,4}\.\d{1,4}$/;

export function updateAppVersions(deps: AppsDeps, input: UpdateAppVersionsInput): string {
	const reason = requireReason(input.reason);
	const min =
		input.minAppVersion === null || input.minAppVersion.trim() === ''
			? null
			: input.minAppVersion.trim();
	const recommended =
		input.recommendedAppVersion === null || input.recommendedAppVersion.trim() === ''
			? null
			: input.recommendedAppVersion.trim();
	const invalid =
		(min !== null && !VERSION_PATTERN.test(min)) ||
		(recommended !== null && !VERSION_PATTERN.test(recommended)) ||
		(input.enforceVersion && min === null);
	if (invalid) throw new AppError('VALIDATION_ERROR', { field: 'version' });
	const now = deps.clock.now();
	const entryId = immediateTransaction(deps.db, (tx) => {
		const app = readApp(deps.db, deps.logger, input.appId);
		if (app === undefined) throw new AppError('UNKNOWN_APP', { field: 'app' });
		tx.update(apps)
			.set({
				minAppVersion: min,
				recommendedAppVersion: recommended,
				enforceVersion: input.enforceVersion,
				updatedAt: now
			})
			.where(eq(apps.id, app.id))
			.run();
		return recordEntry(
			tx,
			{
				adminId: input.actorId,
				action: 'apps.app.versions',
				entity: 'app',
				entityId: app.id,
				before: {
					min_app_version: app.minAppVersion,
					recommended_app_version: app.recommendedAppVersion,
					enforce_version: app.enforceVersion
				},
				after: {
					min_app_version: min,
					recommended_app_version: recommended,
					enforce_version: input.enforceVersion
				},
				reason
			},
			{ clock: deps.clock, ids: deps.ids, logger: deps.logger }
		);
	});
	deps.logger.emit('apps.settings.updated', { key: 'app_versions', scope: 'app' });
	return entryId;
}

export interface NewApp {
	readonly slug: string;
	readonly name: string;
	readonly description?: string;
	readonly clientTypes: unknown;
	readonly links: unknown;
	readonly syncSchema: unknown;
	readonly allowedOrigins?: unknown;
	readonly settingsOverrides?: unknown;
	readonly minAppVersion?: string | null;
	readonly recommendedAppVersion?: string | null;
	readonly enforceVersion?: boolean;
	readonly supportEmail?: string | null;
	readonly postVerifyText?: string | null;
}

/**
 * Alta de una app sin redesplegar (BE-FR-62). Valida las columnas JSON y la coherencia de versiones. Devuelve el id de la app y el
 * de su entrada de auditoría, que la página enlaza al guardar (UX-13; C-54).
 */
export function createApp(
	deps: AppsDeps,
	actorId: string,
	input: NewApp
): { readonly id: string; readonly entryId: string } {
	const prepared = prepareNewApp(deps, input);
	const entryId = immediateTransaction(deps.db, (tx) => {
		writeNewApp(tx, prepared);
		return recordEntry(
			tx,
			{
				adminId: actorId,
				action: 'apps.app.create',
				entity: 'app',
				entityId: prepared.id,
				before: null,
				after: { slug: input.slug, name: input.name, status: 'active' },
				reason: null
			},
			{ clock: deps.clock, ids: deps.ids, logger: deps.logger }
		);
	});
	return { id: prepared.id, entryId };
}

/** Fila de `apps` ya validada, lista para insertar dentro de una transacción (la comparten `createApp` y la importación, spec 005). */
export interface PreparedApp {
	readonly id: string;
	readonly row: AppInsert;
}

/** Valida una app nueva y construye su fila sin escribir nada: la validación y la comprobación del `slug` que antes hacía `createApp`. */
export function prepareNewApp(deps: AppsDeps, input: NewApp): PreparedApp {
	if (!isValidSlug(input.slug)) throw new AppError('VALIDATION_ERROR', { field: 'slug' });
	const clientTypes = ClientTypes.safeParse(input.clientTypes);
	const links = AppLinks.safeParse(input.links);
	const syncSchema = SyncSchema.safeParse(input.syncSchema);
	const allowedOrigins = AllowedOrigins.safeParse(input.allowedOrigins ?? []);
	const overrides = SettingsOverrides.safeParse(input.settingsOverrides ?? {});
	const enforceVersion = input.enforceVersion ?? false;
	if (
		!clientTypes.success ||
		!links.success ||
		!syncSchema.success ||
		!allowedOrigins.success ||
		!overrides.success ||
		(enforceVersion && (input.minAppVersion ?? null) === null)
	)
		throw new AppError('VALIDATION_ERROR', { field: 'app' });
	if (readAppBySlug(deps.db, deps.logger, input.slug) !== undefined)
		throw new AppError('SLUG_TAKEN');

	const id = deps.ids('app');
	const now = deps.clock.now();
	return {
		id,
		row: {
			id,
			slug: input.slug,
			name: input.name,
			description: input.description ?? '',
			clientTypes: clientTypes.data,
			status: 'active',
			links: links.data,
			minAppVersion: input.minAppVersion ?? null,
			recommendedAppVersion: input.recommendedAppVersion ?? null,
			enforceVersion,
			maintenanceActive: false,
			maintenanceMessage: '',
			allowedOrigins: allowedOrigins.data,
			postVerifyText: input.postVerifyText ?? null,
			settingsOverrides: overrides.data,
			syncSchema: syncSchema.data,
			supportEmail: input.supportEmail ?? null,
			createdAt: now,
			updatedAt: now
		}
	};
}

/** Inserta una app preparada dentro de la transacción del llamante; una restricción de la tabla se convierte en `VALIDATION_ERROR`. */
export function writeNewApp(tx: Tx, prepared: PreparedApp): void {
	try {
		insertApp(tx, prepared.row);
	} catch (error) {
		if (isConstraintError(error)) throw new AppError('VALIDATION_ERROR', { field: 'app' });
		throw error;
	}
}

export interface NewOperation {
	readonly key: string;
	readonly name: string;
	readonly kind: OperationKind;
	readonly mode?: 'libre' | 'plantilla';
	readonly model?: string | null;
	readonly fallbackModels?: unknown;
	readonly preferredProvider?: string | null;
	readonly marginOverridePpm?: number | null;
	readonly temperatureMilli?: number;
	readonly reasoningEffort?: ReasoningEffort | null;
	readonly maxOutputTokens?: number | null;
	readonly maxCostMicro: number;
	readonly estimatedMaxCostMicroUsd?: number | null;
	readonly timeoutMs: number;
	readonly capabilities: unknown;
	readonly limits?: unknown;
	readonly transcriptionConfig?: unknown;
	readonly speechConfig?: unknown;
	readonly groupLabel?: string | null;
	readonly active?: boolean;
	/** Motivo del alta, de 1 a 500 caracteres tras recortar (BE-FR-55; C-57). */
	readonly reason: string;
}

/** Alta de una operación del catálogo (BE-FR-77): sus reglas de coherencia se comprueban antes de guardar. Exige el motivo y audita el
 * recortado (C-57). Devuelve también el id de su entrada de auditoría (UX-13; C-54). */
export function createOperation(
	deps: AppsDeps,
	actorId: string,
	appId: string,
	input: NewOperation
): { readonly id: string; readonly entryId: string } {
	const reason = requireReason(input.reason);
	const app = readApp(deps.db, deps.logger, appId);
	if (app === undefined) throw new AppError('UNKNOWN_APP', { field: 'app' });
	const prepared = prepareNewOperation(deps, appId, input);
	if (readOperation(deps.db, deps.logger, appId, input.key) !== undefined) {
		throw new AppError('VALIDATION_ERROR', { field: 'key' });
	}

	const entryId = immediateTransaction(deps.db, (tx) => {
		writeNewOperation(tx, prepared);
		return recordEntry(
			tx,
			{
				adminId: actorId,
				action: 'apps.operation.create',
				entity: 'app_operation',
				entityId: prepared.id,
				before: null,
				after: { key: input.key, kind: input.kind, active: prepared.row.active },
				reason
			},
			{ clock: deps.clock, ids: deps.ids, logger: deps.logger }
		);
	});
	return { id: prepared.id, entryId };
}

/** Fila de `app_operations` ya validada, lista para insertar dentro de una transacción (`createOperation` y la importación, spec 005). */
export interface PreparedOperation {
	readonly id: string;
	readonly row: OperationInsert;
}

/**
 * Valida una operación nueva y construye su fila sin escribir nada. No comprueba que la app exista ni que la clave esté libre: lo
 * hace el llamante (en la importación la app puede ser nueva y la unicidad la garantiza el índice `app_operations_app_key_unique`).
 */
export function prepareNewOperation(
	deps: AppsDeps,
	appId: string,
	input: NewOperation
): PreparedOperation {
	const fallbackModels = FallbackModels.safeParse(input.fallbackModels ?? []);
	const capabilities = Capabilities.safeParse(input.capabilities);
	const limits = OperationLimits.safeParse(input.limits ?? {});
	const transcription =
		input.transcriptionConfig === undefined || input.transcriptionConfig === null
			? { success: true as const, data: null }
			: TranscriptionConfig.safeParse(input.transcriptionConfig);
	const speech =
		input.speechConfig === undefined || input.speechConfig === null
			? { success: true as const, data: null }
			: SpeechConfig.safeParse(input.speechConfig);
	const active = input.active ?? false;
	const rules = operationRuleIssues({
		kind: input.kind,
		active,
		model: input.model ?? null,
		fallbackModels: fallbackModels.success ? fallbackModels.data : [],
		maxOutputTokens: input.maxOutputTokens ?? null,
		transcriptionConfig: transcription.success ? transcription.data : null,
		speechConfig: speech.success ? speech.data : null,
		marginOverridePpm: input.marginOverridePpm ?? null
	});
	// Los importes deben ser enteros seguros y no negativos antes de convertirlos a sus marcas (si no, lanzan).
	const amounts = [
		input.maxCostMicro,
		input.timeoutMs,
		input.marginOverridePpm,
		input.estimatedMaxCostMicroUsd
	];
	const badAmount = amounts.some(
		(amount) => amount !== undefined && amount !== null && !isSafeNonNegative(amount)
	);
	if (
		!fallbackModels.success ||
		!capabilities.success ||
		!limits.success ||
		!transcription.success ||
		!speech.success ||
		badAmount ||
		rules.length > 0
	)
		throw new AppError('VALIDATION_ERROR', { field: 'operation' });

	const id = deps.ids('aop');
	const now = deps.clock.now();
	return {
		id,
		row: {
			id,
			appId,
			key: input.key,
			name: input.name,
			kind: input.kind,
			mode: input.mode ?? 'libre',
			model: input.model ?? null,
			fallbackModels: fallbackModels.data,
			preferredProvider: input.preferredProvider ?? null,
			marginOverridePpm: optionalAmount(input.marginOverridePpm, toPpm),
			temperatureMilli: input.temperatureMilli ?? 700,
			reasoningEffort: input.reasoningEffort ?? null,
			maxOutputTokens: input.maxOutputTokens ?? null,
			maxCostMicro: toMicro(input.maxCostMicro),
			estimatedMaxCostMicroUsd: optionalAmount(input.estimatedMaxCostMicroUsd, toMicroUsd),
			timeoutMs: input.timeoutMs,
			capabilities: capabilities.data,
			limits: limits.data,
			transcriptionConfig: transcription.data,
			speechConfig: speech.data,
			groupLabel: input.groupLabel ?? null,
			active,
			createdAt: now,
			updatedAt: now
		}
	};
}

/** Inserta una operación preparada dentro de la transacción del llamante; una restricción de la tabla se convierte en `VALIDATION_ERROR`. */
export function writeNewOperation(tx: Tx, prepared: PreparedOperation): void {
	try {
		insertOperation(tx, prepared.row);
	} catch (error) {
		if (isConstraintError(error)) throw new AppError('VALIDATION_ERROR', { field: 'operation' });
		throw error;
	}
}

export interface NewTemplateVersionInput {
	readonly actorId: string;
	readonly operationId: string;
	readonly body: unknown;
}

/** Publica una versión nueva de la plantilla de una operación `plantilla` (BE-FR-78, 79). Nunca edita la anterior. Devuelve el número
 * de versión y el id de su entrada de auditoría (UX-13; C-54). */
export function createTemplateVersion(
	deps: AppsDeps,
	input: NewTemplateVersionInput
): { readonly version: number; readonly entryId: string } {
	const operation = readOperationById(deps.db, deps.logger, input.operationId);
	if (operation === undefined || operation.mode !== 'plantilla') {
		throw new AppError('VALIDATION_ERROR', { field: 'operation' });
	}
	const parsed = PromptTemplateBody.safeParse(input.body);
	if (!parsed.success) throw new AppError('VALIDATION_ERROR', { field: 'body' });
	const body = parsed.data;
	const id = deps.ids('tpl');
	const now = deps.clock.now();

	return immediateTransaction(deps.db, (tx) => {
		const version = (latestTemplateVersion(deps.db, operation.id) ?? 0) + 1;
		insertTemplate(tx, {
			id,
			operationId: operation.id,
			version,
			messages: body.messages,
			variables: body.variables,
			responseFormat: body.response_format ?? null,
			tools: body.tools ?? null,
			createdBy: input.actorId,
			createdAt: now
		});
		const entryId = recordEntry(
			tx,
			{
				adminId: input.actorId,
				action: 'apps.template.version',
				entity: 'prompt_template',
				entityId: id,
				before: null,
				after: { version },
				reason: null
			},
			{ clock: deps.clock, ids: deps.ids, logger: deps.logger }
		);
		deps.logger.emit('apps.template.versioned', { version });
		return { version, entryId };
	});
}

/** Parámetro global (`settings`) por clave, o `undefined` si la clave no existe. Lo usan otras funcionalidades. */
export function getSetting(deps: AppsDeps, key: SettingKey): SettingValue | undefined {
	return loadSettings(deps).get(key);
}

/** Nombre y texto propio de pasos siguientes de una app, o `undefined` si la app no existe (BE-FR-64 CA2). */
export function postVerifyTextOf(
	deps: AppsDeps,
	appId: string,
	locale: Locale = 'es'
):
	| {
			readonly name: string;
			readonly postVerifyText: string | null;
			readonly nameLang?: Locale;
			readonly postVerifyTextLang?: Locale;
	  }
	| undefined {
	const app = readAppById(deps.db, deps.logger, appId);
	if (app === undefined) return undefined;
	const translations = readTranslations(AppTranslations, app.translations, 'apps', deps.logger);
	const name = translatedField(app.name, translations, 'name', locale);
	const postVerify =
		app.postVerifyText === null
			? undefined
			: translatedField(app.postVerifyText, translations, 'postVerifyText', locale);
	return {
		name: name.text,
		postVerifyText: postVerify?.text ?? null,
		...(name.lang === undefined ? {} : { nameLang: name.lang }),
		...(postVerify?.lang === undefined ? {} : { postVerifyTextLang: postVerify.lang })
	};
}

/** App activa por su slug (`X-App-Id`, `?app=`). Una app desactivada se trata como desconocida (BE-FR-62). */
export function findActiveAppBySlug(
	deps: AppsDeps,
	slug: string
): { readonly id: string; readonly name: string } | undefined {
	const app = readAppBySlug(deps.db, deps.logger, slug);
	if (app === undefined || app.status !== 'active') return undefined;
	return { id: app.id, name: app.name };
}

/** App por su slug, desactivada incluida: el paso «app» distingue `APP_DISABLED` de `UNKNOWN_APP` (BE-FR-62). */
export function resolveAppBySlug(
	deps: AppsDeps,
	slug: string
):
	| {
			readonly id: string;
			readonly slug: string;
			readonly name: string;
			readonly status: 'active' | 'disabled';
			readonly allowedOrigins: readonly string[];
	  }
	| undefined {
	const app = readAppBySlug(deps.db, deps.logger, slug);
	if (app === undefined) return undefined;
	return {
		id: app.id,
		slug: app.slug,
		name: app.name,
		status: app.status,
		allowedOrigins: app.allowedOrigins
	};
}

/** Orígenes permitidos por alguna app activa: el _preflight_ de CORS solo pide que el origen figure en alguna (T131). */
export function activeAppOrigins(deps: AppsDeps): readonly string[] {
	return listApps(deps.db, deps.logger)
		.filter((app) => app.status === 'active')
		.flatMap((app) => app.allowedOrigins);
}

/** Email de soporte global (`support_email`, BE-FR-58): el que va en el pie de los emails y en Reply-To. */
export function supportEmail(deps: AppsDeps): string {
	const value = getSetting(deps, 'support_email');
	return typeof value === 'string' ? value : 'soporte@mardomingo.com';
}

// ---------------------------------------------------------------------------------------------------------------------
// Estado de la app para `/app/status` (E01; BE-FR-48 CA2, BE-FR-77 CA4, BE-FR-84, BE-FR-85; T193)

export interface AnnouncementDto {
	readonly id: string;
	readonly level: 'info' | 'warning' | 'critical';
	readonly message: string;
	readonly link: string | null;
	readonly endsAt: string | null;
}

/** Anuncios visibles para una app y versión en un instante (api-v1 E01). */
export function announcementsFor(
	deps: AppsDeps,
	input: { readonly appId: string; readonly version: string | null; readonly now: number }
): AnnouncementDto[] {
	return listAnnouncementCandidates(deps.db, input.appId)
		.filter((row) => isVisible(row, input))
		.map((row) => ({
			id: row.id,
			level: row.level,
			message: row.message,
			link: row.link,
			endsAt: row.endsAt === null ? null : new Date(row.endsAt).toISOString()
		}));
}

/** Tiempo máximo total de una operación, con la política de intentos de `ai` (T193). */
function operationTotalMsOf(operation: OperationRow): number {
	const transcription = operation.transcriptionConfig;
	return operation.kind === 'transcription' && transcription !== null
		? operationTotalMs({
				primaryTimeoutMs: transcription.primary.timeout_ms,
				retryWaitsMs: transcription.primary.enabled ? transcription.primary.retry_delays_ms : [],
				fallbackTimeoutsMs: transcription.backup === null ? [] : [transcription.backup.timeout_ms]
			})
		: operationTotalMs({
				primaryTimeoutMs: operation.timeoutMs,
				retryWaitsMs: CHAT_RETRY_WAITS_MS,
				fallbackTimeoutsMs: operation.fallbackModels.map(() => operation.timeoutMs)
			});
}

/** Capacidades de voz publicables: el proveedor y su modelo nunca salen. */
function speechCapabilitiesOf(config: SpeechConfig): SpeechCapabilitiesDto {
	return {
		maxSpeakers: config.maxSpeakers,
		maxCharsPerRequest: config.maxCharsPerRequest,
		maxTurnsPerRequest: config.maxTurnsPerRequest,
		supportsSpeed: config.supportsSpeed,
		sampleRate: config.sampleRate,
		languages: config.languages
	};
}

/** Tiempo máximo total de cada operación activa (T193). */
function operationStatuses(
	deps: AppsDeps,
	appId: string,
	appLimits: Pick<AppSettings, 'max_text_chars' | 'max_image_mb'>
): Record<string, OperationStatusDto> {
	const entries = listOperations(deps.db, deps.logger, appId)
		.filter((operation) => operation.active)
		.map(
			(operation) =>
				[
					operation.key,
					{
						timeoutMs: operationTotalMsOf(operation),
						kind: operation.kind,
						supportsImageInput: operation.capabilities.image_input,
						// Solo el chat admite el tope de salida por petición (spec 002, LV-FR-05).
						supportsMaxOutputTokens: operation.kind === 'chat',
						maxOutputTokens: operation.kind === 'chat' ? operation.maxOutputTokens : null,
						maxCostMicro: operation.maxCostMicro,
						// El límite que aplica el servidor: el de la operación o, si no tiene, el de la app. La voz publica el suyo en `speech`.
						...(operation.kind === 'chat' || operation.kind === 'image'
							? { maxTextChars: resolveOperationLimits(appLimits, operation.limits).max_text_chars }
							: {}),
						// El cliente lo usa para estimar el coste; sin ajuste no aparece. Nunca el modelo ni el proveedor.
						...(operation.kind === 'chat' && operation.reasoningEffort !== null
							? { reasoning: operation.reasoningEffort }
							: {}),
						...(operation.speechConfig === null
							? {}
							: { speech: speechCapabilitiesOf(operation.speechConfig) })
					}
				] as const
		);
	return Object.fromEntries(entries);
}

/**
 * Mínimo de `hold_ttl_seconds` (C-14): la operación más larga de todas las apps más el margen. Cuentan también las inactivas,
 * porque activarlas no vuelve a validar este parámetro.
 */
export function minHoldTtlSecondsOf(deps: Pick<AppsDeps, 'db' | 'logger'>): number {
	const totals = listApps(deps.db, deps.logger).flatMap((app) =>
		listOperations(deps.db, deps.logger, app.id).map(operationTotalMsOf)
	);
	return minHoldTtlSeconds(totals);
}

/** Operación publicada en el estado de la app. Solo `timeoutMs` es anterior a la spec 002; el resto es aditivo. */
export interface OperationStatusDto {
	readonly timeoutMs: number;
	readonly kind: 'chat' | 'transcription' | 'image' | 'speech';
	readonly supportsImageInput: boolean;
	readonly supportsMaxOutputTokens: boolean;
	readonly maxOutputTokens: number | null;
	/** Coste máximo por petición (µc): lo que se reserva como máximo y el tope de la operación. */
	readonly maxCostMicro: number;
	/** Caracteres máximos por petición; solo en operaciones de texto e imagen. */
	readonly maxTextChars?: number;
	/** Esfuerzo de razonamiento configurado (BE-FR-77); solo en operaciones de chat que lo tienen. */
	readonly reasoning?: ReasoningEffort;
	/** Capacidades de una operación de voz (spec 002, LV-FR-16); solo en ellas. Nunca el proveedor. */
	readonly speech?: SpeechCapabilitiesDto;
}

export interface SpeechCapabilitiesDto {
	readonly maxSpeakers: 1 | 2;
	readonly maxCharsPerRequest: number;
	readonly maxTurnsPerRequest: number;
	readonly supportsSpeed: boolean;
	readonly sampleRate: 24000;
	readonly languages: readonly string[];
}

/** Versión del esquema del estado público (spec 002, B-15): sube cuando se añaden campos. Los existentes no cambian. */
export const APP_STATUS_SCHEMA_VERSION = 1;

export interface AppStatusDto {
	readonly schemaVersion: number;
	readonly app: { readonly id: string; readonly name: string };
	readonly minAppVersion: string | null;
	readonly recommendedAppVersion: string | null;
	readonly maintenance: { readonly active: boolean; readonly message: string };
	readonly limits: {
		readonly maxAudioSeconds: number;
		readonly requestsPerMinute: number;
		/** `null`: no hay límite de peticiones en vuelo por cuenta (solo de transcripciones concurrentes). */
		readonly maxConcurrent: number | null;
		readonly maxTextChars: number;
		readonly maxImageMb: number;
	};
	readonly operations: Readonly<Record<string, OperationStatusDto>>;
	readonly links: Readonly<
		Record<
			| 'register'
			| 'login'
			| 'forgotPassword'
			| 'panel'
			| 'account'
			| 'movements'
			| 'usage'
			| 'buyCredits'
			| 'prices'
			| 'terms'
			| 'privacy'
			| 'acceptableUse',
			string
		>
	>;
	readonly supportEmail: string;
	readonly announcements: readonly AnnouncementDto[];
}

/**
 * Estado público de una app. Nunca bloquea: informa del mantenimiento y de la versión, y no exige versión ni sesión. Los
 * enlaces salen de la URL pública de la web (`webBaseUrl`).
 */
export function appStatusOf(
	deps: AppsDeps,
	input: {
		readonly appId: string;
		readonly version: string | null;
		readonly now: number;
		readonly webBaseUrl: string;
	}
): AppStatusDto | undefined {
	const app = readApp(deps.db, deps.logger, input.appId);
	const access = appAccessOf(deps, input.appId);
	if (app === undefined || access === undefined) return undefined;
	const web = input.webBaseUrl.replace(/\/$/, '');
	const maintenance = access.globalMaintenance.active
		? access.globalMaintenance
		: { active: access.maintenance.active, message: access.maintenance.message };
	const settings = getEffectiveConfig(deps, { appId: input.appId }).settings;
	return {
		schemaVersion: APP_STATUS_SCHEMA_VERSION,
		app: { id: app.slug, name: app.name },
		minAppVersion: access.minAppVersion,
		recommendedAppVersion: access.recommendedAppVersion,
		maintenance: { active: maintenance.active, message: maintenance.message },
		limits: {
			maxAudioSeconds: settings.max_audio_seconds,
			requestsPerMinute: settings.ai_requests_per_minute,
			maxConcurrent: null,
			maxTextChars: settings.max_text_chars,
			maxImageMb: settings.max_image_mb
		},
		operations: operationStatuses(deps, input.appId, settings),
		links: {
			register: `${web}/registro?app=${encodeURIComponent(app.slug)}`,
			login: `${web}/login`,
			forgotPassword: `${web}/recuperar`,
			panel: `${web}/panel`,
			account: `${web}/panel/perfil`,
			movements: `${web}/panel/movimientos`,
			usage: `${web}/panel/consumo`,
			buyCredits: `${web}/panel/comprar`,
			prices: `${web}/precios`,
			terms: `${web}/terminos`,
			privacy: `${web}/privacidad`,
			acceptableUse: `${web}/uso-aceptable`
		},
		supportEmail: supportEmail(deps),
		announcements: announcementsFor(deps, input)
	};
}

/** Fecha de última modificación del esquema de la app, para la caché de `sync`. */
export function syncSchemaStampOf(deps: AppsDeps, appId: string): number {
	const updatedAt = readAppUpdatedAt(deps.db, appId);
	if (updatedAt === undefined) throw new AppError('UNKNOWN_APP', { field: 'app' });
	return updatedAt;
}

/** Esquema de sincronización de la app: categorías y estrategias que el documento debe respetar (BE-FR-39). */
export function syncSchemaOf(deps: AppsDeps, appId: string): SyncSchema {
	const app = readApp(deps.db, deps.logger, appId);
	if (app === undefined) throw new AppError('UNKNOWN_APP', { field: 'app' });
	return app.syncSchema;
}

/** Nombre visible de cada app de la lista (para el panel: movimientos y consumo). Las ids desconocidas no aparecen. */
/** Nombres legibles de las operaciones del catálogo (W24, T263): nunca el id interno ni el modelo. */
export function operationNamesOf(
	deps: Pick<AppsDeps, 'db' | 'logger'>,
	ids: readonly string[],
	locale: Locale = 'es'
): Map<string, string> {
	if (ids.length === 0) return new Map();
	const rows = deps.db
		.select({
			id: appOperations.id,
			name: appOperations.name,
			translations: appOperations.translations
		})
		.from(appOperations)
		.where(inArray(appOperations.id, [...ids]))
		.all();
	return new Map(
		rows.map((row) => {
			const translations = readTranslations(
				OperationTranslations,
				row.translations,
				'app_operations',
				deps.logger
			);
			return [row.id, translatedField(row.name, translations, 'name', locale).text];
		})
	);
}

/** Clave de cada operación (`improve`, `enhance`…) por su id; para agrupar y filtrar las estadísticas (T320). */
export function operationKeysOf(
	db: Pick<Db, 'select'>,
	ids: readonly string[]
): Map<string, string> {
	if (ids.length === 0) return new Map();
	const rows = db
		.select({ id: appOperations.id, key: appOperations.key })
		.from(appOperations)
		.where(inArray(appOperations.id, [...ids]))
		.all();
	return new Map(rows.map((row) => [row.id, row.key]));
}

export function appNamesOf(
	deps: Pick<AppsDeps, 'db' | 'logger'>,
	ids: readonly string[],
	locale: Locale = 'es'
): Map<string, string> {
	if (ids.length === 0) return new Map();
	const rows = deps.db
		.select({ id: apps.id, name: apps.name, translations: apps.translations })
		.from(apps)
		.where(inArray(apps.id, [...ids]))
		.all();
	return new Map(
		rows.map((row) => {
			const translations = readTranslations(AppTranslations, row.translations, 'apps', deps.logger);
			return [row.id, translatedField(row.name, translations, 'name', locale).text];
		})
	);
}

/** App activa para el panel (W32, BE-FR-49.11): nombre, descripción y enlaces de descarga y de acceso cuando existen. */
export interface PanelApp {
	readonly id: string;
	readonly name: string;
	readonly description: string;
	readonly downloadUrl: string | null;
	readonly accessUrl: string | null;
	/** Solo cuando el texto es de reserva y está en otro idioma que la página (ID-FR-005). */
	readonly nameLang?: Locale | undefined;
	readonly descriptionLang?: Locale | undefined;
}

/** Apps activas, por nombre. El enlace de descarga sale de `links.download_url`; el de acceso, de un `landing` externo. */
export function activeAppsForPanel(
	deps: Pick<AppsDeps, 'db' | 'logger'>,
	locale: Locale = 'es'
): PanelApp[] {
	return deps.db
		.select()
		.from(apps)
		.where(eq(apps.status, 'active'))
		.orderBy(asc(apps.name))
		.all()
		.map((row) => {
			const translations = readTranslations(AppTranslations, row.translations, 'apps', deps.logger);
			const name = translatedField(row.name, translations, 'name', locale);
			const description = translatedField(row.description, translations, 'description', locale);
			return {
				id: row.id,
				name: name.text,
				description: description.text,
				downloadUrl: row.links.download_url ?? null,
				accessUrl: row.links.landing.type === 'external' ? row.links.landing.url : null,
				...(name.lang === undefined ? {} : { nameLang: name.lang }),
				...(description.lang === undefined ? {} : { descriptionLang: description.lang })
			};
		});
}
