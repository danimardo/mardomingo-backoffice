// Contenido de `apps` por idioma (spec 007, ID-FR-021): lectura y escritura de la columna `translations` de apps, operaciones y
// anuncios. Cada escritura valida con su esquema estricto, pide motivo y se audita en la misma transacción. Una columna que no
// encaja al leer se registra (`apps.config.corrupt`) y se usa el español; el dato no se toca.
import { eq } from 'drizzle-orm';
import type { z } from 'zod';
import type { Db } from '$lib/server/db/client';
import { immediateTransaction, type Tx } from '$lib/server/db/tx';
import { recordEntry } from '$lib/server/features/audit';
import type { Logger } from '$lib/server/logging/logger';
import { AppError } from '$lib/server/shared/errors';
import { requireReason } from '$lib/server/shared/reason';
import {
	AnnouncementTranslations,
	AppTranslations,
	OperationTranslations
} from '$lib/schemas/common/translations';
import type { AnnouncementsAdminDeps } from './announcements-admin';
import { announcements, appOperations, apps } from './schema';
import type { AppsDeps } from './service';

type TranslatedTable = 'apps' | 'app_operations' | 'announcements';

/** Traducciones guardadas ya validadas; `{}` (solo español) si la columna no encaja. */
export function readTranslations<S extends z.ZodType>(
	schema: S,
	value: unknown,
	table: TranslatedTable,
	logger: Logger
): z.infer<S> | Record<string, never> {
	const parsed = schema.safeParse(value);
	if (parsed.success) return parsed.data;
	logger.emit('apps.config.corrupt', { table, field: 'translations' });
	return {};
}

export function appTranslationsOf(
	deps: Pick<AppsDeps, 'db' | 'logger'>,
	appId: string
): AppTranslations {
	const row = deps.db
		.select({ translations: apps.translations })
		.from(apps)
		.where(eq(apps.id, appId))
		.get();
	return readTranslations(AppTranslations, row?.translations ?? {}, 'apps', deps.logger);
}

export function operationTranslationsOf(
	deps: Pick<AppsDeps, 'db' | 'logger'>,
	operationId: string
): OperationTranslations {
	const row = deps.db
		.select({ translations: appOperations.translations })
		.from(appOperations)
		.where(eq(appOperations.id, operationId))
		.get();
	return readTranslations(
		OperationTranslations,
		row?.translations ?? {},
		'app_operations',
		deps.logger
	);
}

/** Traducciones de todos los anuncios, por id, para la lista de la administración. */
export function announcementTranslationsOf(deps: {
	readonly db: Db;
	readonly logger: Logger;
}): ReadonlyMap<string, AnnouncementTranslations> {
	const rows = deps.db
		.select({ id: announcements.id, translations: announcements.translations })
		.from(announcements)
		.all();
	return new Map(
		rows.map((row) => [
			row.id,
			readTranslations(AnnouncementTranslations, row.translations, 'announcements', deps.logger)
		])
	);
}

function parsed<S extends z.ZodType>(schema: S, value: unknown): z.infer<S> {
	const result = schema.safeParse(value);
	if (!result.success) throw new AppError('VALIDATION_ERROR', { field: 'translations' });
	return result.data;
}

export interface UpdateTranslationsInput {
	readonly actorId: string;
	readonly id: string;
	readonly translations: unknown;
	readonly reason: string;
}

interface Change {
	readonly action: string;
	readonly entity: string;
	/** Lee lo guardado, o `undefined` si la fila no existe. */
	readonly before: (tx: Tx) => { readonly translations: unknown } | undefined;
	readonly write: (tx: Tx) => void;
}

function saveTranslations(
	deps: AppsDeps | AnnouncementsAdminDeps,
	input: UpdateTranslationsInput,
	next: unknown,
	change: Change
): string {
	const reason = requireReason(input.reason);
	const auditDeps = { clock: deps.clock, ids: deps.ids, logger: deps.logger };
	return immediateTransaction(deps.db, (tx) => {
		const current = change.before(tx);
		if (current === undefined) throw new AppError('NOT_FOUND', { field: 'id' });
		change.write(tx);
		return recordEntry(
			tx,
			{
				adminId: input.actorId,
				action: change.action,
				entity: change.entity,
				entityId: input.id,
				before: { translations: current.translations },
				after: { translations: next },
				reason
			},
			auditDeps
		);
	});
}

/** Guarda las traducciones de una app (sustituye las anteriores). Devuelve el id de la entrada de auditoría. */
export function updateAppTranslations(deps: AppsDeps, input: UpdateTranslationsInput): string {
	const next = parsed(AppTranslations, input.translations);
	const entryId = saveTranslations(deps, input, next, {
		action: 'apps.app.translate',
		entity: 'app',
		before: (tx) =>
			tx.select({ translations: apps.translations }).from(apps).where(eq(apps.id, input.id)).get(),
		write: (tx) => {
			tx.update(apps)
				.set({ translations: next, updatedAt: deps.clock.now() })
				.where(eq(apps.id, input.id))
				.run();
		}
	});
	deps.logger.emit('apps.settings.updated', { key: 'translations', scope: 'app' });
	return entryId;
}

export function updateOperationTranslations(
	deps: AppsDeps,
	input: UpdateTranslationsInput
): string {
	const next = parsed(OperationTranslations, input.translations);
	const entryId = saveTranslations(deps, input, next, {
		action: 'apps.operation.translate',
		entity: 'operation',
		before: (tx) =>
			tx
				.select({ translations: appOperations.translations })
				.from(appOperations)
				.where(eq(appOperations.id, input.id))
				.get(),
		write: (tx) => {
			tx.update(appOperations)
				.set({ translations: next, updatedAt: deps.clock.now() })
				.where(eq(appOperations.id, input.id))
				.run();
		}
	});
	deps.logger.emit('apps.operation.updated', {});
	return entryId;
}

export function updateAnnouncementTranslations(
	deps: AnnouncementsAdminDeps,
	input: UpdateTranslationsInput
): string {
	const next = parsed(AnnouncementTranslations, input.translations);
	const entryId = saveTranslations(deps, input, next, {
		action: 'apps.announcement.translate',
		entity: 'announcement',
		before: (tx) =>
			tx
				.select({ translations: announcements.translations })
				.from(announcements)
				.where(eq(announcements.id, input.id))
				.get(),
		write: (tx) => {
			tx.update(announcements)
				.set({ translations: next, updatedAt: deps.clock.now() })
				.where(eq(announcements.id, input.id))
				.run();
		}
	});
	deps.logger.emit('apps.announcement.updated', {});
	return entryId;
}
