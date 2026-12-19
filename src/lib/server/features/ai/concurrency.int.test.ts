// Concurrencia de reservas en `/ai/chat` (BE-FR-71, FR-029; T175). Las reservas se hacen dentro de transacciones
// `BEGIN IMMEDIATE`, así que varias peticiones simultáneas no reservan más saldo del que hay: las que no caben se rechazan
// sin llamar al proveedor.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { userBalances } from '$lib/server/features/credits/schema';
import { FAKE_OK } from '$lib/server/adapters/openrouter/fake';
import { aiOperations } from './schema';
import { modelCache } from './schema';
import { toEpochMs } from '$lib/shared/time';
import { runChat } from './service';
import {
	chatBody,
	chatFixture,
	WELCOME_MICRO,
	type ChatFixture
} from '../../../../../tests/builders/chat';
import { appOperations } from '$lib/server/features/apps/schema';
import { eq, and } from 'drizzle-orm';
import { SEEDED_APP_ID } from '../../../../../tests/setup/integration.global-setup';
import { toMicro } from '$lib/shared/money';

const CHARGE_MICRO = 776_480;
/**
 * Tope de 500 créditos por reserva. La capacidad es el saldo (1.000) más la deuda permitida (`max_debt`, 200): caben dos
 * reservas (1.000) y la tercera (1.500) no.
 */
const MAX_COST_MICRO = 500_000_000;

let f: ChatFixture;

beforeEach(() => {
	f = chatFixture();
	f.base.db
		.update(appOperations)
		.set({ maxCostMicro: toMicro(MAX_COST_MICRO) })
		.where(and(eq(appOperations.appId, SEEDED_APP_ID), eq(appOperations.key, 'improve')))
		.run();
});

afterEach(() => {
	f.close();
});

describe('concurrencia de reservas (BE-FR-71)', () => {
	it('con saldo para dos reservas, de cinco peticiones simultáneas solo dos llegan al proveedor', async () => {
		// Cada reserva ocupa 500 créditos, más que el tope diario de una cuenta sin compra real. Esta prueba mide el saldo bajo
		// concurrencia: la cuenta tiene compra real y queda exenta del tope (el tope tiene sus propias pruebas en credits).
		f.base.db
			.update(userBalances)
			.set({ hasRealPurchase: true })
			.where(eq(userBalances.userId, f.userId))
			.run();
		f.gateway.holdNext();
		f.gateway.holdNext();

		const [first, second, ...rest] = [1, 2, 3, 4, 5].map(() =>
			runChat(f.deps, f.context(), chatBody())
		);
		// Las tres que no caben fallan al reservar, sin esperar a las dos retenidas.
		const rejected = await Promise.allSettled(rest);

		expect(f.gateway.chatCalls).toHaveLength(2);
		expect(rejected.map((item) => item.status)).toEqual(['rejected', 'rejected', 'rejected']);
		for (const item of rejected) {
			// Hay saldo de sobra para la petición, pero lo retienen las otras dos: motivo transitorio `reserve` (LV-FR-06).
			expect(item.status === 'rejected' ? item.reason : undefined).toMatchObject({
				code: 'INSUFFICIENT_BALANCE',
				details: {
					reason: 'reserve',
					totalMicro: WELCOME_MICRO,
					reservedMicro: 2 * MAX_COST_MICRO,
					debtMicro: 0
				}
			});
		}

		f.gateway.held[0]?.resolve(FAKE_OK);
		f.gateway.held[1]?.resolve(FAKE_OK);
		await Promise.all([first, second]);

		expect(f.base.credits.getBalance(f.userId)).toMatchObject({
			totalMicro: WELCOME_MICRO - 2 * CHARGE_MICRO,
			reservedMicro: 0
		});
		const rows = f.base.db.select().from(aiOperations).all();
		expect(rows.filter((row) => row.status === 'ok')).toHaveLength(2);
		expect(rows.filter((row) => row.status === 'rejected')).toHaveLength(3);
	});
});

describe('16 peticiones simultáneas con tope de salida (LV-FR-05, LV-FR-13; B-06)', () => {
	// Precios altos para que la reserva sin tope (4.096 tokens de salida) sea grande: ≈ 159 créditos cada una.
	function priceModels() {
		for (const modelId of [
			'mistralai/mistral-small',
			'openai/gpt-5.6-luna',
			'anthropic/claude-haiku-5.5'
		]) {
			f.base.db
				.insert(modelCache)
				.values({
					modelId,
					pricing: { inputPerMTokMicroUsd: 1_000_000, outputPerMTokMicroUsd: 20_000_000 },
					modalities: ['text'],
					supportedParameters: [],
					fetchedAt: toEpochMs(1_792_879_200_000)
				})
				.run();
		}
		f.base.db
			.update(userBalances)
			.set({ hasRealPurchase: true })
			.where(eq(userBalances.userId, f.userId))
			.run();
	}

	it('con tope pequeño caben las 16 reservas a la vez; sin tope no caben, y el cobro real nunca supera la reserva', async () => {
		priceModels();

		const withCap = await Promise.allSettled(
			Array.from({ length: 16 }, () =>
				runChat(f.deps, f.context(), { ...chatBody(), maxOutputTokens: 250 })
			)
		);
		expect(withCap.map((item) => item.status)).toEqual(Array<string>(16).fill('fulfilled'));

		const rows = f.base.db.select().from(aiOperations).all();
		expect(rows.filter((row) => row.status === 'ok')).toHaveLength(16);
		for (const row of rows) {
			expect(row.chargedMicro).toBeLessThanOrEqual(row.holdMicro ?? 0);
		}

		for (let i = 0; i < 16; i++) f.gateway.holdNext();
		const withoutCap = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16].map(() =>
			runChat(f.deps, f.context(), chatBody())
		);
		const refused = await Promise.race([
			Promise.allSettled(withoutCap.slice(12)),
			new Promise<never>((_, reject) => {
				setTimeout(() => {
					reject(new Error('sin rechazo'));
				}, 2_000);
			})
		]);
		expect(refused.some((item) => item.status === 'rejected')).toBe(true);
		for (const held of f.gateway.held) held.resolve(FAKE_OK);
		await Promise.allSettled(withoutCap);
	});
});
