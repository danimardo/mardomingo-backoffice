// Estado público de la app con su tarifa (E01; spec 002, LV-FR-11, LV-FR-12). Compone tres funcionalidades que no se importan
// entre sí (`apps` no conoce `ai` ni `pricing`; ARCHITECTURE.md §3): el estado sale de `apps`, el catálogo de precios de `ai` y la
// tarifa de `pricing`. Si a una operación le falta el precio de algún modelo asignado, no aparece en `pricing`: no se inventa.
import {
	appStatusOf,
	chatOperationOf,
	getEffectiveConfig,
	type AppStatusDto,
	type AppsDeps,
	type OperationStatusDto,
	type SpeechCapabilitiesDto
} from '$lib/server/features/apps';
import { modelPricesOf, publicVoicesOf, type PublicVoice } from '$lib/server/features/ai';
import type { AiDeps } from '$lib/server/features/ai';
import {
	publishedPricingOf,
	type PricingDeps,
	type PublishedPricing
} from '$lib/server/features/pricing';

/** Una operación de voz publica, además de sus capacidades, las voces que admite (sin el identificador del proveedor). */
export type PublicOperationStatus = Omit<OperationStatusDto, 'speech'> & {
	readonly speech?: SpeechCapabilitiesDto & { readonly voices: readonly PublicVoice[] };
};

export type PublicAppStatus = Omit<AppStatusDto, 'operations'> & {
	readonly operations: Readonly<Record<string, PublicOperationStatus>>;
	readonly pricing: PublishedPricing;
	/** El servidor admite `maxChargeMicro` en `/ai/*` (BE-FR-107). Un servidor anterior no publica el campo. */
	readonly supportsMaxChargeMicro: true;
};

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

	// Voz: las voces de cada operación salen del catálogo de su proveedor, y su tarifa de la tarifa por 1.000 caracteres.
	const speech = Object.entries(status.operations).flatMap(([key, operation]) => {
		const config = chatOperationOf(deps.apps, input.appId, key)?.speech ?? null;
		const effective = getEffectiveConfig(deps.apps, { appId: input.appId, operationKey: key });
		if (operation.speech === undefined || config === null || effective.operation === null)
			return [];
		return [
			{ key, provider: config.provider, marginPpm: effective.operation.marginPpm, operation }
		];
	});
	const providers = new Map(speech.map(({ key, provider }) => [key, provider]));
	const operations = Object.fromEntries(
		Object.entries(status.operations).map(([key, { speech: capabilities, ...rest }]) => {
			const provider = providers.get(key);
			const entry: PublicOperationStatus =
				capabilities === undefined || provider === undefined
					? rest
					: { ...rest, speech: { ...capabilities, voices: publicVoicesOf(provider) } };
			return [key, entry];
		})
	);

	return {
		...status,
		supportsMaxChargeMicro: true,
		operations,
		pricing: publishedPricingOf(
			deps.pricing,
			priced,
			speech.map(({ key, provider, marginPpm }) => ({ key, provider, marginPpm }))
		)
	};
}
