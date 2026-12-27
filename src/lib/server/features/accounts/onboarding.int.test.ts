// Cierre de los primeros pasos contra SQLite real (spec 011, BE-FR-129; PP-FR-003, PP-FR-006).
import { eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
	EMAIL,
	accountsFixture,
	registration,
	verificationTokenFor,
	type AccountsFixture
} from '../../../../../tests/builders/accounts';
import { appLogin } from '../../../../../tests/builders/app-session';
import { createAccounts, type Accounts } from './index';
import { user } from './schema';

let fixture: AccountsFixture;
let accounts: Accounts;

beforeEach(() => {
	fixture = accountsFixture();
	accounts = createAccounts(fixture.config);
});

afterEach(() => {
	fixture.close();
});

async function verified(): Promise<string> {
	await accounts.register(registration());
	await accounts.verifyEmail(verificationTokenFor(fixture.mail, EMAIL));
	const row = fixture.database.db.select().from(user).where(eq(user.email, EMAIL)).get();
	if (row === undefined) throw new Error('falta la cuenta');
	return row.id;
}

describe('primeros pasos [BE-FR-129/CA2]', () => {
	it('una cuenta nueva no ha cerrado la tarjeta ni ha entrado desde una app', async () => {
		const id = await verified();

		expect(accounts.onboardingFacts(id)).toEqual({ dismissed: false, appLogin: false });
	});

	it('cerrarla es definitivo y repetirlo no cambia la fecha', async () => {
		const id = await verified();

		accounts.dismissOnboarding(id);
		const first = accounts.exportProfile(id)?.onboardingDismissedAt;
		accounts.dismissOnboarding(id);

		expect(accounts.onboardingFacts(id).dismissed).toBe(true);
		expect(first).not.toBeNull();
		expect(accounts.exportProfile(id)?.onboardingDismissedAt).toBe(first);
	});

	it('el borrado de la cuenta anula la fecha', async () => {
		const id = await verified();
		accounts.dismissOnboarding(id);

		accounts.anonymizeUser(id);

		expect(accounts.onboardingFacts(id).dismissed).toBe(false);
	});

	it('el inicio de sesión desde una app cuenta', async () => {
		const id = await verified();

		await accounts.loginFromApp(appLogin());

		expect(accounts.onboardingFacts(id).appLogin).toBe(true);
	});
});
