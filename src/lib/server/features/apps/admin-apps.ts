// Lectura de las apps para la administración (W39–W40; T310). Solo lectura: las escrituras pasan por `createApp`,
// `updateAppOverrides` y `createOperation`, que validan y auditan.
import type { ReasoningEffort } from './domain/reasoning';
import { and, asc, count, eq } from 'drizzle-orm';
import type { Db } from '$lib/server/db/client';
import type { Capabilities, SettingsOverrides } from './json-schemas';
import { apps, appOperations } from './schema';

export interface AdminAppRow {
	readonly id: string;
	readonly slug: string;
	readonly name: string;
	readonly status: string;
	readonly description: string | null;
	readonly supportEmail: string | null;
	readonly maintenanceActive: boolean;
	readonly maintenanceMessage: string;
}

export function listAppsForAdmin(deps: { readonly db: Db }): AdminAppRow[] {
	return deps.db
		.select({
			id: apps.id,
			slug: apps.slug,
			name: apps.name,
			status: apps.status,
			description: apps.description,
			maintenanceActive: apps.maintenanceActive,
			maintenanceMessage: apps.maintenanceMessage,
			supportEmail: apps.supportEmail
		})
		.from(apps)
		.orderBy(asc(apps.name))
		.all();
}

/** Número de operaciones de cada app, por id de app (listado de `/admin/apps`; solo lectura). */
export function operationCountsForAdmin(deps: { readonly db: Db }): ReadonlyMap<string, number> {
	const rows = deps.db
		.select({ appId: appOperations.appId, total: count() })
		.from(appOperations)
		.groupBy(appOperations.appId)
		.all();
	return new Map(rows.map((row) => [row.appId, row.total]));
}

export function appForAdmin(deps: { readonly db: Db }, slug: string): AdminAppRow | null {
	return (
		deps.db
			.select({
				id: apps.id,
				slug: apps.slug,
				name: apps.name,
				status: apps.status,
				description: apps.description,
				supportEmail: apps.supportEmail,
				maintenanceActive: apps.maintenanceActive,
				maintenanceMessage: apps.maintenanceMessage
			})
			.from(apps)
			.where(eq(apps.slug, slug))
			.get() ?? null
	);
}

export interface AdminOperationRow {
	readonly id: string;
	readonly key: string;
	readonly kind: 'chat' | 'transcription' | 'image' | 'speech';
	readonly mode: 'libre' | 'plantilla';
	readonly model: string | null;
	readonly active: boolean;
	readonly capabilities: Capabilities;
	readonly estimatedMaxCostMicroUsd: number | null;
	readonly timeoutMs: number;
	readonly groupLabel: string | null;
	readonly maxOutputTokens: number | null;
	readonly temperatureMilli: number;
	readonly reasoningEffort: ReasoningEffort | null;
	readonly maxCostMicro: number;
	readonly marginOverridePpm: number | null;
}

/** Una operación de una app para la ficha de W41 (solo lectura). */
export function operationForAdmin(
	deps: { readonly db: Db },
	appId: string,
	key: string
): AdminOperationRow | null {
	return (
		deps.db
			.select({
				id: appOperations.id,
				key: appOperations.key,
				kind: appOperations.kind,
				mode: appOperations.mode,
				model: appOperations.model,
				active: appOperations.active,
				capabilities: appOperations.capabilities,
				estimatedMaxCostMicroUsd: appOperations.estimatedMaxCostMicroUsd,
				timeoutMs: appOperations.timeoutMs,
				maxOutputTokens: appOperations.maxOutputTokens,
				temperatureMilli: appOperations.temperatureMilli,
				reasoningEffort: appOperations.reasoningEffort,
				maxCostMicro: appOperations.maxCostMicro,
				marginOverridePpm: appOperations.marginOverridePpm,
				groupLabel: appOperations.groupLabel
			})
			.from(appOperations)
			.where(and(eq(appOperations.appId, appId), eq(appOperations.key, key)))
			.get() ?? null
	);
}

/** Operaciones de una app para la lista de su ficha (W40), con lo que hace falta para elegir cuál abrir. Solo lectura. */
export function operationsOfApp(deps: { readonly db: Db }, appId: string) {
	return deps.db
		.select({
			key: appOperations.key,
			name: appOperations.name,
			kind: appOperations.kind,
			active: appOperations.active,
			maxCostMicro: appOperations.maxCostMicro
		})
		.from(appOperations)
		.where(eq(appOperations.appId, appId))
		.orderBy(asc(appOperations.key))
		.all();
}

/** Operaciones de la misma app con la misma etiqueta de grupo (W41: aplicar al grupo). Solo lectura. */
export function operationsInGroup(
	deps: { readonly db: Db },
	appId: string,
	groupLabel: string
): { readonly id: string; readonly key: string }[] {
	return deps.db
		.select({ id: appOperations.id, key: appOperations.key })
		.from(appOperations)
		.where(and(eq(appOperations.appId, appId), eq(appOperations.groupLabel, groupLabel)))
		.orderBy(asc(appOperations.key))
		.all();
}

/** Datos completos de una app para el formulario de la ficha (W40): los campos editables, en su forma guardada. */
export interface AdminAppDetails {
	readonly id: string;
	readonly name: string;
	readonly description: string;
	readonly supportEmail: string | null;
	readonly postVerifyText: string | null;
	readonly links: unknown;
	readonly allowedOrigins: unknown;
	readonly syncSchema: unknown;
	readonly minAppVersion: string | null;
	readonly recommendedAppVersion: string | null;
	readonly enforceVersion: boolean;
	/** Sobrescrituras guardadas: el formulario del login por navegador las completa sin perder las demás (spec 003). */
	readonly settingsOverrides: SettingsOverrides;
}

export function appDetailsForAdmin(
	deps: { readonly db: Db },
	slug: string
): AdminAppDetails | null {
	return (
		deps.db
			.select({
				id: apps.id,
				name: apps.name,
				description: apps.description,
				supportEmail: apps.supportEmail,
				postVerifyText: apps.postVerifyText,
				links: apps.links,
				allowedOrigins: apps.allowedOrigins,
				syncSchema: apps.syncSchema,
				minAppVersion: apps.minAppVersion,
				recommendedAppVersion: apps.recommendedAppVersion,
				enforceVersion: apps.enforceVersion,
				settingsOverrides: apps.settingsOverrides
			})
			.from(apps)
			.where(eq(apps.slug, slug))
			.get() ?? null
	);
}
