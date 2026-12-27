// Plazo de la IP de las aceptaciones legales (BE-FR-83), también la de la renuncia de cada compra. La aceptación (documento,
// versión, fecha, idioma) se conserva: es la prueba del consentimiento. Solo la llama `privacy`.
import { and, isNotNull, lt } from 'drizzle-orm';
import { immediateTransaction } from '$lib/server/db/tx';
import type { EpochMs } from '$lib/shared/time';
import { termsAcceptances } from './schema';
import type { LegalDeps } from './service';

/** Borra la IP de las aceptaciones anteriores a `before` y devuelve cuántas tocó. No se puede deshacer. */
export function purgeAcceptanceIps(deps: Pick<LegalDeps, 'db'>, before: EpochMs): number {
	return immediateTransaction(
		deps.db,
		(tx) =>
			tx
				.update(termsAcceptances)
				.set({ ip: null })
				.where(and(isNotNull(termsAcceptances.ip), lt(termsAcceptances.acceptedAt, before)))
				.run().changes
	);
}
