// Cargo conocido (BE-FR-105; LC-FR-01 a 04 y 16) contra SQLite real y el doble de OpenRouter: la repetición informa de lo que se
// cobró la primera vez, y mientras no haya una entrega el reintento es gratuito.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { runChat } from './service';
import {
	chatBody,
	chatFixture,
	WELCOME_MICRO,
	type ChatFixture
} from '../../../../../tests/builders/chat';

const KEY = '3f2b8c4e-1a2b-4c3d-8e9f-0a1b2c3d4e5f';
const CHARGE_MICRO = 776_480;
const WINDOW_MS = 10 * 60 * 1000;
const FAILED = { status: 'error', reason: 'http', httpStatus: 500 } as const;

let f: ChatFixture;

beforeEach(() => {
	f = chatFixture();
});

afterEach(() => {
	f.close();
});

/** Ejecuta la petición y desconecta al cliente en cuanto el proveedor responde: cobrada y no entregada. */
async function chargedButUndelivered(): Promise<void> {
	const controller = new AbortController();
	f.gateway.afterNextAnswer(() => {
		controller.abort();
	});
	await runChat(f.deps, f.context({ idempotencyKey: KEY, signal: controller.signal }), chatBody());
}

/** Principal, su reintento y el respaldo. */
function failAllAttempts(): void {
	for (let attempt = 0; attempt < 3; attempt += 1) f.gateway.answerNext(FAILED);
}

const retry = () => runChat(f.deps, f.context({ idempotencyKey: KEY }), chatBody());
const balance = () => f.base.credits.getBalance(f.userId).totalMicro;

describe('cargo conocido (LC-FR-01 a 04, 16)', () => {
	it('repetir una operación entregada informa de lo cobrado', async () => {
		const first = await retry();

		await expect(retry()).rejects.toMatchObject({
			code: 'DUPLICATE_REQUEST',
			details: { operationId: first?.operationId, chargedMicro: CHARGE_MICRO }
		});
		expect(first).not.toHaveProperty('originalChargedMicro');
		expect(f.gateway.chatCalls).toHaveLength(1);
	});

	it('la repetición gratuita informa del cargo original y después la duplicada también', async () => {
		await chargedButUndelivered();

		const replay = await retry();

		expect(replay).toMatchObject({ chargedMicro: 0, originalChargedMicro: CHARGE_MICRO });
		await expect(retry()).rejects.toMatchObject({
			code: 'DUPLICATE_REQUEST',
			details: { operationId: replay?.operationId, chargedMicro: CHARGE_MICRO }
		});
		expect(balance()).toBe(WELCOME_MICRO - CHARGE_MICRO);
	});

	it('es gratis hasta entregar aunque las repeticiones fallen o se cancelen', async () => {
		await chargedButUndelivered();
		failAllAttempts();
		await expect(retry()).rejects.toMatchObject({ code: 'PROVIDER_ERROR' });
		f.base.clock.advance(WINDOW_MS - 1_000);
		const cancelled = new AbortController();
		f.gateway.holdNext();
		const pending = runChat(
			f.deps,
			f.context({ idempotencyKey: KEY, signal: cancelled.signal }),
			chatBody()
		);
		cancelled.abort();
		await pending;
		f.base.clock.advance(WINDOW_MS - 1_000);

		const delivered = await retry();

		expect(delivered).toMatchObject({ chargedMicro: 0, originalChargedMicro: CHARGE_MICRO });
		expect(balance()).toBe(WELCOME_MICRO - CHARGE_MICRO);
	});

	it('vencida la ventana, se cobra como petición nueva', async () => {
		await chargedButUndelivered();
		f.base.clock.advance(WINDOW_MS + 1_000);

		const again = await retry();

		expect(again?.chargedMicro).toBe(CHARGE_MICRO);
		expect(again).not.toHaveProperty('originalChargedMicro');
	});

	it('un fallo sin cargo previo no hace gratuito el reintento', async () => {
		failAllAttempts();
		await expect(retry()).rejects.toMatchObject({ code: 'PROVIDER_ERROR' });

		const second = await retry();

		expect(second?.chargedMicro).toBe(CHARGE_MICRO);
		expect(second).not.toHaveProperty('originalChargedMicro');
	});
});
