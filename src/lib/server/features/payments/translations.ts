// Nombre de los paquetes por idioma (spec 007, ID-FR-021). Solo toca `translations`: ni el precio ni la bonificación. La escritura
// pide motivo y se audita en la misma transacción; una columna que no encaja al leer se registra y se usa el español.
import { eq } from 'drizzle-orm';
import type { Clock } from '$lib/server/adapters/clock/clock';
import type { Db } from '$lib/server/db/client';
import { immediateTransaction } from '$lib/server/db/tx';
import { recordEntry } from '$lib/server/features/audit';
import type { Logger } from '$lib/server/logging/logger';
import { AppError } from '$lib/server/shared/errors';
import type { IdGenerator } from '$lib/server/shared/ids';
import { requireReason } from '$lib/server/shared/reason';
import { PackTranslations } from '$lib/schemas/common/translations';
import { packs } from './schema';

export interface PackTranslationsDeps {
	readonly db: Db;
	readonly logger: Logger;
	readonly clock: Clock;
	readonly ids: IdGenerator;
}

export function readPackTranslations(value: unknown, logger: Logger): PackTranslations {
	const parsed = PackTranslations.safeParse(value);
	if (parsed.success) return parsed.data;
	logger.emit('payments.translations.corrupt', {});
	return {};
}

/** Traducciones de todos los paquetes, por id, para la administración. */
export function packTranslationsOf(deps: {
	readonly db: Db;
	readonly logger: Logger;
}): ReadonlyMap<string, PackTranslations> {
	const rows = deps.db.select({ id: packs.id, translations: packs.translations }).from(packs).all();
	return new Map(rows.map((row) => [row.id, readPackTranslations(row.translations, deps.logger)]));
}

export function updatePackTranslations(
	deps: PackTranslationsDeps,
	input: {
		readonly actorId: string;
		readonly id: string;
		readonly translations: unknown;
		readonly reason: string;
	}
): string {
	const reason = requireReason(input.reason);
	const parsed = PackTranslations.safeParse(input.translations);
	if (!parsed.success) throw new AppError('VALIDATION_ERROR', { field: 'translations' });
	return immediateTransaction(deps.db, (tx) => {
		const current = tx
			.select({ translations: packs.translations })
			.from(packs)
			.where(eq(packs.id, input.id))
			.get();
		if (current === undefined) throw new AppError('NOT_FOUND', { field: 'id' });
		tx.update(packs)
			.set({ translations: parsed.data, updatedAt: deps.clock.now() })
			.where(eq(packs.id, input.id))
			.run();
		return recordEntry(
			tx,
			{
				adminId: input.actorId,
				action: 'payments.pack.translate',
				entity: 'pack',
				entityId: input.id,
				before: { translations: current.translations },
				after: { translations: parsed.data },
				reason
			},
			{ clock: deps.clock, ids: deps.ids, logger: deps.logger }
		);
	});
}
