// Login desde `lexvox` con la misma cuenta que en `secretario` (spec 002, LV-FR-01, LV-FR-02; T006): una cuenta, un saldo.
// La sesión de cada app queda ligada a su app y el saldo no depende de la app desde la que se entra.
import { eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { appsTestContext } from '../../../../../tests/builders/apps';
import {
	accountsFixture,
	EMAIL,
	type AccountsFixture
} from '../../../../../tests/builders/accounts';
import { appLogin, verifiedAccount } from '../../../../../tests/builders/app-session';
import { seedLexvox } from '../../../../../tests/builders/lexvox';
import { SEEDED_APP_ID } from '../../../../../tests/setup/integration.global-setup';
import { userBalances } from '../credits/schema';
import { session } from './schema';

let fixture: AccountsFixture;

beforeEach(() => {
	fixture = accountsFixture();
});

afterEach(() => {
	fixture.close();
});

describe('login desde lexvox', () => {
	it('la misma cuenta entra en las dos apps, cada sesión con su app y con un único saldo', async () => {
		const lexvox = seedLexvox(appsTestContext(fixture.database.db));
		await verifiedAccount(fixture);

		const fromSecretario = await fixture.accounts.loginFromApp(appLogin());
		const fromLexvox = await fixture.accounts.loginFromApp(appLogin({ appId: lexvox.appId }));

		const rowOf = (token: string) =>
			fixture.database.db.select().from(session).where(eq(session.token, token)).get();
		const secretarioRow = rowOf(fromSecretario.token);
		const lexvoxRow = rowOf(fromLexvox.token);
		expect(secretarioRow?.appId).toBe(SEEDED_APP_ID);
		expect(lexvoxRow?.appId).toBe(lexvox.appId);
		expect(lexvoxRow?.userId).toBe(secretarioRow?.userId);
		// El saldo es de la cuenta: no hay un monedero por app.
		const userId = lexvoxRow?.userId ?? '';
		expect(userId).not.toBe('');
		expect(
			fixture.database.db.select().from(userBalances).where(eq(userBalances.userId, userId)).all()
		).toHaveLength(1);
		expect(fixture.config.credits.getBalance(userId).totalMicro).toBeGreaterThanOrEqual(0);
		expect(fromLexvox.user.email).toBe(EMAIL);
	});

	it('una app inactiva o inexistente no admite el login', async () => {
		await verifiedAccount(fixture);

		const outcome = await fixture.accounts
			.loginFromApp(appLogin({ appId: 'app_no_existe' }))
			.catch((error: unknown) => error);

		expect(outcome).toBeInstanceOf(Error);
	});
});
