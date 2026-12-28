// Exportación al formato del fichero de aplicación (spec 005, IM-FR-22 a IM-FR-24). Pura: recibe la app y sus operaciones ya
// leídas y devuelve el fichero. Lleva los valores vigentes como `proposal`; nunca ids, fechas, mantenimiento, ajustes ni anuncios.
import { AppFile, FORMAT_VERSION, fileIssuesOf, type FileIssue } from './format';

/** App con los campos que viajan en el fichero. */
export interface ExportableApp {
	readonly slug: string;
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
}

/** Operación con los campos que viajan en el fichero (importes en números enteros planos). */
export interface ExportableOperation {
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
	readonly estimatedMaxCostMicroUsd: number | null;
	readonly transcriptionConfig: unknown;
	readonly speechConfig: unknown;
}

export type ExportResult =
	| {
			readonly ok: true;
			readonly file: AppFile;
			/** Claves de las operaciones que no caben en el formato v1 (modo plantilla) y quedan fuera del fichero. */
			readonly omitted: readonly string[];
	  }
	| {
			/** Un dato guardado no cumple el formato (p. ej. una versión mínima que no es `x.y.z`): no se exporta a medias. */
			readonly ok: false;
			readonly issues: readonly FileIssue[];
			readonly omitted: readonly string[];
	  };

export function exportAppFile(
	app: ExportableApp,
	operations: readonly ExportableOperation[]
): ExportResult {
	const exported = operations.filter((operation) => operation.mode === 'libre');
	const omitted = operations
		.filter((operation) => operation.mode !== 'libre')
		.map((operation) => operation.key);
	const file = {
		format_version: FORMAT_VERSION,
		app: {
			slug: app.slug,
			name: app.name,
			description: app.description,
			client_types: app.clientTypes,
			allowed_origins: app.allowedOrigins,
			links: app.links,
			min_app_version: app.minAppVersion,
			recommended_app_version: app.recommendedAppVersion,
			enforce_version: app.enforceVersion,
			support_email: app.supportEmail
		},
		sync_schema: app.syncSchema,
		operations: exported.map((operation) => ({
			key: operation.key,
			name: operation.name,
			kind: operation.kind,
			mode: 'libre',
			temperature_milli: operation.temperatureMilli,
			max_output_tokens: operation.maxOutputTokens,
			// Solo si está definido: así un fichero sin razonamiento lo sigue aceptando un importador anterior.
			...(operation.reasoningEffort === null
				? {}
				: { reasoning_effort: operation.reasoningEffort }),
			timeout_ms: operation.timeoutMs,
			capabilities: operation.capabilities,
			limits: operation.limits,
			group_label: operation.groupLabel,
			transcription_config: operation.transcriptionConfig,
			speech_config: operation.speechConfig,
			proposal: {
				model: operation.model,
				fallback_models: operation.fallbackModels,
				max_cost_micro: operation.maxCostMicro,
				margin_ppm: operation.marginOverridePpm,
				estimated_max_cost_micro_usd: operation.estimatedMaxCostMicroUsd
			}
		}))
	};
	// La validación es la misma del importador: si lo exportado no lo aceptaría, se informa en vez de entregar un fichero roto.
	const parsed = AppFile.safeParse(file);
	if (!parsed.success) return { ok: false, issues: fileIssuesOf(parsed.error), omitted };
	return { ok: true, file: parsed.data, omitted };
}
