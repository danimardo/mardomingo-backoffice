// Lo que supera el saldo y `max_debt` lo absorbe el administrador (BE-FR-17): el cobro se confirma y la operación queda
// registrada con su causa (`debt_cap`). Contra SQLite real, con sus restricciones.
import { eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { FAKE_OK } from '$lib/server/adapters/openrouter/fake';
import { aiOperations } from './schema';
import { runChat } from './service';
import {
	chatBody,
	chatFixture,
	WELCOME_MICRO,
	type ChatFixture
} from '../../../../../tests/builders/chat';

/** `max_debt` por defecto: 200 créditos. */
const MAX_DEBT_MICRO = 200_000_000;

let f: ChatFixture;

beforeEach(() => {
	f = chatFixture();
});

afterEach(() => {
	f.close();
});

describe('cobro que supera el saldo y max_debt (BE-FR-17)', () => {
	it('cobra hasta saldo más max_debt y registra el exceso como absorbido por deuda', async () => {
		f.gateway.answerNext({ ...FAKE_OK, costMicroUsd: 1_000_000 });

		const result = await runChat(f.deps, f.context(), chatBody());

		expect(result?.chargedMicro).toBe(WELCOME_MICRO + MAX_DEBT_MICRO);
		expect(f.base.credits.getBalance(f.userId).debtMicro).toBe(MAX_DEBT_MICRO);
		const row = f.base.db
			.select()
			.from(aiOperations)
			.where(eq(aiOperations.id, result?.operationId ?? ''))
			.get();
		expect(row).toMatchObject({
			status: 'ok',
			chargedMicro: WELCOME_MICRO + MAX_DEBT_MICRO,
			absorbedReason: 'debt_cap'
		});
		expect(row?.absorbedMicro).toBeGreaterThan(0);
	});
});
