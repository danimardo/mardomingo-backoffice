// La respuesta real de `/app/status` contra el esquema que publica el OpenAPI (E01). `parse` descarta los campos que el
// esquema no declara: si algo se pierde o no valida, el documento se ha separado del servicio.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { modelCache } from '$lib/server/features/ai/schema';
import { announcements } from '$lib/server/features/apps/schema';
import { toEpochMs } from '$lib/shared/time';
import { appsTestContext } from '../../../../tests/builders/apps';
import { chatFixture, type ChatFixture } from '../../../../tests/builders/chat';
import { LEXVOX_MODELS, seedLexvox, seedLexvoxSpeech } from '../../../../tests/builders/lexvox';
import { publicAppStatusOf } from './app-status';
import { AppStatusSchema } from './openapi';

const NOW = 1_792_879_200_000;
let f: ChatFixture;
let appId: string;

beforeEach(() => {
	f = chatFixture();
	const ctx = appsTestContext(f.base.db);
	appId = seedLexvox(ctx).appId;
	seedLexvoxSpeech(ctx, appId);
	const models = Object.values(LEXVOX_MODELS).flatMap((level) => [level.model, level.fallback]);
	for (const modelId of new Set(models)) {
		f.base.db
			.insert(modelCache)
			.values({
				modelId,
				pricing: { inputPerMTokMicroUsd: 100_000, outputPerMTokMicroUsd: 300_000 },
				modalities: ['text'],
				supportedParameters: [],
				fetchedAt: toEpochMs(NOW)
			})
			.run();
	}
	for (const [id, endsAt, link] of [
		['ann_con_fin', toEpochMs(NOW + 60_000), 'https://web.test/aviso'],
		['ann_sin_fin', null, null]
	] as const) {
		f.base.db
			.insert(announcements)
			.values({ id, level: 'info', message: 'Aviso', link, startsAt: toEpochMs(NOW - 1), endsAt })
			.run();
	}
});

afterEach(() => {
	f.close();
});

describe('OpenAPI de `/app/status`', () => {
	it('declara todos los campos que devuelve el servicio, con su tipo', () => {
		const status = publicAppStatusOf(
			{ apps: f.deps.apps, ai: f.deps, pricing: f.deps.pricing },
			{ appId, version: '1.0.0', now: NOW, webBaseUrl: 'https://web.test' }
		);
		// El fixture recorre las ramas: anuncios con y sin fin, tarifas de texto y de voz.
		expect(status?.announcements.map((item) => item.endsAt === null).sort()).toEqual([false, true]);
		const kinds = Object.values(status?.pricing.operations ?? {}).map((tariff) => tariff.kind);
		expect(new Set(kinds)).toEqual(new Set(['chat', 'speech']));

		// El JSON es lo que viaja: quita los `undefined`.
		const sent: unknown = JSON.parse(JSON.stringify(status));
		expect(AppStatusSchema.parse(sent)).toEqual(sent);
	});
});
