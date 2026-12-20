// Estado público de la app con su tarifa (E01; spec 002, LV-FR-11, LV-FR-12). Compone tres funcionalidades que no se importan
// entre sí (`apps` no conoce `ai` ni `pricing`; ARCHITECTURE.md §3): el estado sale de `apps`, el catálogo de precios de `ai` y la
// tarifa de `pricing`. Si a una operación le falta el precio de algún modelo asignado, no aparece en `pricing`: no se inventa.
import {
	appStatusOf,
	getEffectiveConfig,
	type AppStatusDto,
	type AppsDeps
} from '$lib/server/features/apps';
import { modelPricesOf } from '$lib/server/features/ai';
import type { AiDeps } from '$lib/server/features/ai';
import {
	publishedPricingOf,
	type PricingDeps,
	type PublishedPricing
} from '$lib/server/features/pricing';

export interface PublicAppStatus extends AppStatusDto {
	readonly pricing: PublishedPricing;
}

export function publicAppStatusOf(
	deps: { readonly apps: AppsDeps; readonly ai: AiDeps; readonly pricing: PricingDeps },
	input: {
		readonly appId: string;
		readonly version: string | null;
		readonly now: number;
		readonly webBaseUrl: string;
	}
): PublicAppStatus | undefined {
	const status = appStatusOf(deps.apps, input);
	if (status === undefined) return undefined;

	const chat = Object.entries(status.operations)
		.filter(([, operation]) => operation.kind === 'chat')
		.flatMap(([key]) => {
			const operation = getEffectiveConfig(deps.apps, {
				appId: input.appId,
				operationKey: key
			}).operation;
			if (operation === null) return [];
			const modelIds = [operation.model, ...operation.fallbackModels].filter(
				(id): id is string => id !== null
			);
			return [{ key, marginPpm: operation.marginPpm, modelIds }];
		});

	const catalog = modelPricesOf(deps.ai, [
		...new Set(chat.flatMap((operation) => operation.modelIds))
	]);
	const priced = chat.map((operation) => {
		const prices = operation.modelIds.flatMap((id) => {
			const price = catalog.get(id);
			return price === undefined ? [] : [price];
		});
		// Un modelo sin precio conocido deja la operación sin tarifa: con solo una parte, el máximo podría quedarse corto.
		const complete = operation.modelIds.length > 0 && prices.length === operation.modelIds.length;
		return { key: operation.key, marginPpm: operation.marginPpm, prices: complete ? prices : [] };
	});

	return { ...status, pricing: publishedPricingOf(deps.pricing, priced) };
}
