// Precios de catálogo de los modelos (spec 002, LV-FR-12): la ruta del estado público los pasa a `pricing` para derivar la
// tarifa, porque `apps` y `pricing` no importan `ai` (ARCHITECTURE.md §3). Solo los de la caché; los desconocidos no aparecen.
import type { Db } from '$lib/server/db/client';
import { allModelIds, pricesOf } from './repository';

export interface ModelCatalogPrice {
	readonly inputPerMTokMicroUsd: number;
	readonly outputPerMTokMicroUsd: number;
}

export function modelPricesOf(
	deps: { readonly db: Db },
	modelIds: readonly string[]
): Map<string, ModelCatalogPrice> {
	return new Map(
		[...pricesOf(deps.db, modelIds)].map(([modelId, price]) => [
			modelId,
			{
				inputPerMTokMicroUsd: price.inputPerMTokMicroUsd,
				outputPerMTokMicroUsd: price.outputPerMTokMicroUsd
			}
		])
	);
}

/**
 * Modelos conocidos: los de la caché de precios. La importación de apps (spec 005) los toma como lista de modelos admitidos y la
 * ruta se los pasa a `apps` por parámetro, porque `apps` no importa `ai`. Vacío si la caché aún no se ha cargado.
 */
export function knownModelIdsOf(deps: { readonly db: Db }): Set<string> {
	return new Set(allModelIds(deps.db));
}
