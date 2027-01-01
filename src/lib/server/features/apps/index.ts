// API pública de `apps` (ARCHITECTURE.md §4): el resto de funcionalidades y las rutas solo importan este fichero.
export {
	createApp,
	createOperation,
	appAccessOf,
	appNamesOf,
	operationNamesOf,
	operationKeysOf,
	activeAppsForPanel,
	type PanelApp,
	announcementsFor,
	appStatusOf,
	type AnnouncementDto,
	type AppStatusDto,
	type OperationStatusDto,
	type SpeechCapabilitiesDto,
	APP_STATUS_SCHEMA_VERSION,
	chatOperationOf,
	type AppAccess,
	largestAudioMbOf,
	type ChatOperation,
	type ChatTemplate,
	createTemplateVersion,
	activeAppOrigins,
	findActiveAppBySlug,
	postVerifyTextOf,
	getEffectiveConfig,
	getSetting,
	resolveAppBySlug,
	supportEmail,
	setAppMaintenance,
	updateAppDetails,
	updateAppVersions,
	updateAppOverrides,
	updateSetting,
	type AppsDeps,
	type EffectiveConfig,
	type EffectiveOperation,
	type NewApp,
	type NewOperation,
	type NewTemplateVersionInput,
	type UpdateAppOverridesInput,
	type UpdateSettingInput
} from './service';
export { isValidSlug } from './domain/slug';
export {
	browserLoginByIdOf,
	browserLoginOf,
	DEFAULT_BROWSER_LOGIN_PATH,
	type BrowserLoginApp
} from './browser-login';
export type { AppSettings, CeilingConflict } from './config';
export { ceilingConflictsOf } from './config';
export { DEFAULT_PACKS, DEFAULT_SETTINGS, type DefaultPack } from './defaults';
export { seedApps, SECRETARIO_APP_ID } from './seed';
export { SECRETARIO_SYNC_SCHEMA } from './defaults';
export type { SyncSchema } from './json-schemas';
export { appHeadersOf, type AppHeaders } from './contract';
export { APPS_LOG_EVENTS, type AppsLogFields } from './events';

export { totalTimeoutMs, fitWithin, type TimedAttempt } from './domain/total-timeout';
export { CHAT_RETRY_WAITS_MS, operationTotalMs } from './domain/operation-timing';
export { syncSchemaOf, syncSchemaStampOf } from './service';
export { announcementsForPanel, type PanelAnnouncement } from './panel-announcements';

// Anuncios del administrador (T315). Las llama solo la composición (W49).
export {
	createAnnouncement,
	deactivateAnnouncement,
	updateAnnouncement,
	listAnnouncements,
	appOptionsForAnnouncements,
	validatedAnnouncement,
	type AnnouncementInput,
	type AnnouncementRow,
	type AnnouncementsAdminDeps
} from './announcements-admin';

// Landings públicas (T346; W01 y W02).
export {
	activeOperationsForPrices,
	landingRows,
	landingRowBySlug,
	type PricedOperationRow
} from './landings';
export {
	appPageOf,
	landingListOf,
	type AppPage,
	type LandingAppRow,
	type LandingListItem
} from './presenters';

export {
	appForAdmin,
	appDetailsForAdmin,
	operationsOfApp,
	listAppsForAdmin,
	operationCountsForAdmin,
	type AdminAppDetails,
	type AdminAppRow
} from './admin-apps';

// Activación de operaciones de IA (W41; T311). La comprobación del modelo vive en `ai`.
export {
	activateOperation,
	deactivateOperation,
	type ActivationCheck,
	type ActivationRejection
} from './activation';
export { acceptsModelChange } from './domain/operation-model';
export {
	REASONING_EFFORTS,
	acceptsReasoningEffort,
	type ReasoningEffort
} from './domain/reasoning';
export { operationForAdmin, operationsInGroup, type AdminOperationRow } from './admin-apps';
export {
	updateOperationSettings,
	updateOperationMargin,
	updateOperationModel,
	updateOperationReasoning,
	OperationSafeSettings,
	type OperationSafeSettings as OperationSafeSettingsValue
} from './operation-settings';

// Previsualización de cambios de parámetros económicos (W38; T309). No escribe.
export { previewSettingChange, type SettingPreview } from './setting-preview';

// Modelos asignados a operaciones activas, para la vigilancia de `ai` (T335).
export { assignedModelsOf, type AssignedModelRow } from './assigned-models';

// Importación y exportación de apps por fichero (spec 005).
export { AppFile, FORMAT_VERSION, fileIssuesOf, type FileIssue } from './domain/app-file/format';
export { parseAppFileText, type ParsedFile, type RejectReason } from './domain/app-file/parse';
export { appFileJsonSchema } from './domain/app-file/json-schema';
export { exportAppFile, type ExportResult } from './domain/app-file/export';
export { exportApp } from './export-app';
export type {
	ImportLimits,
	ImportPlan,
	OperationDecision,
	PlannedOperation
} from './domain/app-file/plan';
export {
	importApp,
	planFor,
	planIssuesOf,
	previewImport,
	type ImportInput,
	type ImportResult,
	type PreviewInput
} from './import-app';

// Contenido por idioma (spec 007, lote 5). Las escrituras las usan solo las rutas de administración.
export {
	appTranslationsOf,
	operationTranslationsOf,
	announcementTranslationsOf,
	updateAppTranslations,
	updateOperationTranslations,
	updateAnnouncementTranslations,
	type UpdateTranslationsInput
} from './translations';
