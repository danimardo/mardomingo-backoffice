// Estado público de `lexvox` con límites, operaciones y tarifa (spec 002, LV-FR-01, LV-FR-02, LV-FR-04, LV-FR-11, LV-FR-12).
// Contra SQLite real: la app y sus 15 operaciones como las configura el administrador, los precios del catálogo y la tarifa
// derivada con la misma fórmula del cobro.
import { eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
	appOperations as appOperationsTable,
	promptTemplates
} from '$lib/server/features/apps/schema';
import { modelCache } from '$lib/server/features/ai/schema';
import { chargeFor } from '$lib/server/features/pricing';
import { toEpochMs } from '$lib/shared/time';
import { appsTestContext } from '../../../../tests/builders/apps';
import { chatFixture, type ChatFixture } from '../../../../tests/builders/chat';
import {
	LEXVOX_LEVELS,
	LEXVOX_LIMITS,
	LEXVOX_MODELS,
	LEXVOX_SLUG,
	LEXVOX_TASKS,
	LEXVOX_TEMPERATURE_MILLI,
	LEXVOX_TIMEOUT_MS,
	seedLexvox,
	type LexvoxSeed
} from '../../../../tests/builders/lexvox';
import { publicAppStatusOf } from './app-status';

let f: ChatFixture;
let lexvox: LexvoxSeed;

const PRICES: Record<string, { in: number; out: number }> = {
	'mistralai/mistral-small': { in: 100_000, out: 300_000 },
	'openai/gpt-5.6-luna': { in: 250_000, out: 2_000_000 },
	'anthropic/claude-haiku-5.5': { in: 1_000_000, out: 5_000_000 }
};

function priceCatalog(except: readonly string[] = []) {
	for (const [modelId, price] of Object.entries(PRICES)) {
		if (except.includes(modelId)) continue;
		f.base.db
			.insert(modelCache)
			.values({
				modelId,
				pricing: { inputPerMTokMicroUsd: price.in, outputPerMTokMicroUsd: price.out },
				modalities: ['text'],
				supportedParameters: [],
				fetchedAt: toEpochMs(1_792_879_200_000)
			})
			.run();
	}
}

function status() {
	const result = publicAppStatusOf(
		{ apps: f.deps.apps, ai: f.deps, pricing: f.deps.pricing },
		{
			appId: lexvox.appId,
			version: '1.0.0',
			now: 1_792_879_200_000,
			webBaseUrl: 'https://web.test'
		}
	);
	if (result === undefined) throw new Error('la app lexvox debía existir');
	return result;
}

beforeEach(() => {
	f = chatFixture();
	lexvox = seedLexvox(appsTestContext(f.base.db));
});

afterEach(() => {
	f.close();
});

describe('razonamiento publicado (BE-FR-77)', () => {
	it('solo aparece en las operaciones con ajuste, sin modelo ni proveedor', () => {
		expect(status().operations.translate_balanced).not.toHaveProperty('reasoning');

		f.base.db
			.update(appOperationsTable)
			.set({ reasoningEffort: 'high' })
			.where(eq(appOperationsTable.key, 'translate_balanced'))
			.run();
		const { operations } = status();

		expect(operations.translate_balanced?.reasoning).toBe('high');
		expect(operations.translate_eco).not.toHaveProperty('reasoning');
		expect(JSON.stringify(operations)).not.toMatch(/mistral|openai|anthropic|openrouter/i);
	});
});

describe('configuración de lexvox (LV-FR-01, LV-FR-02, LV-FR-04)', () => {
	it('cada operación publica su límite de texto, o el de la app si no tiene uno propio', () => {
		f.base.db
			.update(appOperationsTable)
			.set({ limits: { max_text_chars: 50_000 } })
			.where(eq(appOperationsTable.key, 'translate_eco'))
			.run();
		f.base.db
			.update(appOperationsTable)
			.set({ limits: {} })
			.where(eq(appOperationsTable.key, 'translate_max'))
			.run();
		const { operations, limits } = status();

		expect(operations.translate_eco?.maxTextChars).toBe(50_000);
		expect(operations.translate_max?.maxTextChars).toBe(limits.maxTextChars);
	});

	it('existen las 15 operaciones de chat libre, con el tiempo de 180 s y la entrada de imagen solo en visión', () => {
		const { operations } = status();

		expect(Object.keys(operations).sort()).toEqual(
			LEXVOX_TASKS.flatMap((task) => LEXVOX_LEVELS.map((level) => `${task}_${level}`)).sort()
		);
		for (const [key, operation] of Object.entries(operations)) {
			expect(operation).toMatchObject({
				kind: 'chat',
				supportsMaxOutputTokens: true,
				supportsImageInput: key.startsWith('vision_')
			});
			// `timeoutMs` es el máximo total de la operación (todos los intentos y respaldos): nunca menos que los 180 s por intento.
			expect(operation.timeoutMs).toBeGreaterThanOrEqual(LEXVOX_TIMEOUT_MS);
		}
	});

	it('cada tarea lleva su temperatura fija y ninguna operación tiene plantilla', () => {
		const rows = f.base.db
			.select({
				id: appOperationsTable.id,
				key: appOperationsTable.key,
				temp: appOperationsTable.temperatureMilli,
				mode: appOperationsTable.mode
			})
			.from(appOperationsTable)
			.where(eq(appOperationsTable.appId, lexvox.appId))
			.all();
		const templates = f.base.db
			.select({ id: promptTemplates.operationId })
			.from(promptTemplates)
			.all();

		expect(rows).toHaveLength(15);
		for (const row of rows) {
			const task = LEXVOX_TASKS.find((candidate) => row.key.startsWith(`${candidate}_`));
			expect(row.temp).toBe(task === undefined ? -1 : LEXVOX_TEMPERATURE_MILLI[task]);
			expect(row.mode).toBe('libre');
			expect(templates.map((template) => template.id)).not.toContain(row.id);
		}
	});

	it('publica los límites propios: 120 por minuto, 100.000 caracteres, 2 MB y sin límite de concurrencia', () => {
		expect(status().limits).toMatchObject({
			requestsPerMinute: LEXVOX_LIMITS.ai_requests_per_minute,
			maxTextChars: LEXVOX_LIMITS.max_text_chars,
			maxImageMb: LEXVOX_LIMITS.max_image_mb,
			maxConcurrent: null
		});
		expect(status().schemaVersion).toBe(1);
		expect(status().app.id).toBe(LEXVOX_SLUG);
	});
});

describe('tarifa publicada (LV-FR-12)', () => {
	it('cada operación con todos sus modelos en el catálogo publica su tarifa, sin modelo ni proveedor', () => {
		priceCatalog();
		const { pricing, operations } = status();

		expect(Object.keys(pricing.operations).sort()).toEqual(Object.keys(operations).sort());
		expect(pricing.version).toMatch(/^[0-9a-f]{8}$/);
		const text = JSON.stringify(pricing);
		expect(text).not.toMatch(/mistral|openai|anthropic|claude|gpt/i);
	});

	it('el cobro por catálogo no supera la tarifa publicada más el redondeo, para varias operaciones y consumos', () => {
		priceCatalog();
		const { pricing } = status();

		for (const level of LEXVOX_LEVELS) {
			const key = `translate_${level}`;
			const tariff = pricing.operations[key];
			if (tariff?.kind !== 'chat') throw new Error(`falta la tarifa de texto de ${key}`);
			const prices = [LEXVOX_MODELS[level].model, LEXVOX_MODELS[level].fallback].map(
				(id) => PRICES[id]
			);
			for (const tokens of [
				{ input: 3_000, output: 2_500 },
				{ input: 120_000, output: 4_000 },
				{ input: 1, output: 1 }
			]) {
				// El modelo más caro por dirección, que es sobre el que se garantiza la cota.
				const worstIn = Math.max(...prices.map((p) => p?.in ?? 0));
				const worstOut = Math.max(...prices.map((p) => p?.out ?? 0));
				const costMicroUsd = Math.ceil(
					(tokens.input * worstIn + tokens.output * worstOut) / 1_000_000
				);
				const { chargeMicro } = chargeFor(f.deps.pricing, {
					appId: lexvox.appId,
					operationKey: key,
					costMicroUsd,
					provider: 'openrouter'
				});
				const bound =
					(tokens.input * tariff.inputPerMTokMicro + tokens.output * tariff.outputPerMTokMicro) /
					1_000_000;
				expect(chargeMicro).toBeLessThanOrEqual(Math.ceil(bound) + tariff.roundingMicro);
			}
		}
	});

	it('una operación con algún modelo sin precio conocido no aparece en pricing, y no se inventa uno', () => {
		priceCatalog(['anthropic/claude-haiku-5.5']);
		const { pricing } = status();

		expect(pricing.operations['translate_max']).toBeUndefined();
		expect(pricing.operations['translate_eco']).toBeDefined();
	});

	it('la versión no cambia si no cambia ningún precio y cambia cuando cambia uno', () => {
		priceCatalog();
		const first = status().pricing.version;
		expect(status().pricing.version).toBe(first);

		f.base.db
			.update(modelCache)
			.set({ pricing: { inputPerMTokMicroUsd: 999_000, outputPerMTokMicroUsd: 5_000_000 } })
			.where(eq(modelCache.modelId, 'anthropic/claude-haiku-5.5'))
			.run();
		expect(status().pricing.version).not.toBe(first);
	});

	it('mantiene los campos anteriores del estado con su forma', () => {
		priceCatalog();
		const body = status();

		expect(body).toMatchObject({
			app: { id: LEXVOX_SLUG, name: 'LexVox' },
			maintenance: { active: false },
			announcements: []
		});
		expect(typeof body.limits.maxAudioSeconds).toBe('number');
		expect(body.links.register).toContain('/registro?app=lexvox');
		expect(typeof body.supportEmail).toBe('string');
	});
});
