// Exportación de una app al formato del fichero (spec 005, IM-FR-22 a IM-FR-24): lee la app y sus operaciones (activas e
// inactivas) y las entrega como el mismo JSON que se importa. Solo lectura: no audita, pero emite `apps.export.downloaded`.
import { AppError } from '$lib/server/shared/errors';
import { exportAppFile, type ExportResult } from './domain/app-file/export';
import { listOperations, readAppBySlug } from './repository';
import type { AppsDeps } from './service';

/** `UNKNOWN_APP` si no existe la app. Si algún dato guardado no cumple el formato, devuelve `ok: false` con las incidencias. */
export function exportApp(deps: AppsDeps, slug: string): ExportResult {
	const row = readAppBySlug(deps.db, deps.logger, slug);
	if (row === undefined) throw new AppError('UNKNOWN_APP', { field: 'app' });
	const operations = listOperations(deps.db, deps.logger, row.id);
	const result = exportAppFile(
		{
			slug: row.slug,
			name: row.name,
			description: row.description,
			clientTypes: row.clientTypes,
			allowedOrigins: row.allowedOrigins,
			links: row.links,
			minAppVersion: row.minAppVersion,
			recommendedAppVersion: row.recommendedAppVersion,
			enforceVersion: row.enforceVersion,
			supportEmail: row.supportEmail,
			syncSchema: row.syncSchema
		},
		operations.map((operation) => ({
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
			marginOverridePpm: operation.marginOverridePpm,
			estimatedMaxCostMicroUsd: operation.estimatedMaxCostMicroUsd,
			transcriptionConfig: operation.transcriptionConfig,
			speechConfig: operation.speechConfig
		}))
	);
	if (result.ok) {
		deps.logger.emit('apps.export.downloaded', {
			appSlug: row.slug,
			operations: result.file.operations.length
		});
	}
	return result;
}
