// Idioma de la cuenta contra SQLite real (BE-FR-119, BE-FR-121; ID-FR-014, ID-FR-015). El segundo idioma activo se inyecta:
// los textos compilados siguen siendo españoles, así que el idioma de un correo se comprueba en su `lang`.
import { eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
	EMAIL,
	accountsFixture,
	registration,
	verificationTokenFor,
	type AccountsFixture
} from '../../../../../tests/builders/accounts';
import { appLogin, bearer, verifiedAccount } from '../../../../../tests/builders/app-session';
import {
	authorizeParams,
	newPkce,
	setBrowserLogin
} from '../../../../../tests/builders/desktop-client';
import type { Locale } from '$lib/shared/locale';
import { createAccounts, sessionUserOf, type Accounts } from './index';
import { user } from './schema';

let fixture: AccountsFixture;
let accounts: Accounts;
let enabled: readonly Locale[];

beforeEach(() => {
	fixture = accountsFixture();
	enabled = ['es', 'en'];
	const enabledLocales = () => enabled;
	accounts = createAccounts({
		...fixture.config,
		enabledLocales,
		notifications: { ...fixture.config.notifications, enabledLocales }
	});
});

afterEach(() => {
	fixture.close();
});

const rowOf = (email: string = EMAIL) =>
	fixture.database.db.select().from(user).where(eq(user.email, email)).get();
const lastHtml = () => fixture.mail.sent.at(-1)?.html ?? '';

async function verified(overrides: Parameters<typeof registration>[0] = {}): Promise<string> {
	await accounts.register(registration(overrides));
	await accounts.verifyEmail(verificationTokenFor(fixture.mail, EMAIL));
	const row = rowOf();
	if (row === undefined) throw new Error('falta la cuenta');
	return row.id;
}

const login = (localeHint?: Locale) =>
	accounts.login({
		email: EMAIL,
		password: registration().password,
		redirectTo: undefined,
		remoteIp: null,
		localeHint
	});

describe('alta [BE-FR-119]', () => {
	it('guarda el idioma de la pantalla y la verificación sale en él', async () => {
		await accounts.register(registration({ locale: 'en' }));

		expect(rowOf()?.locale).toBe('en');
		expect(lastHtml()).toContain('<html lang="en">');
	});

	it('con un solo idioma activo no guarda nada y el correo sale en español', async () => {
		enabled = ['es'];
		await accounts.register(registration({ locale: 'es' }));

		expect(rowOf()?.locale).toBeNull();
		expect(lastHtml()).toContain('<html lang="es">');
	});
});

describe('inicio de sesión [BE-FR-119]', () => {
	it('una cuenta sin idioma recibe en español hasta que el primer acceso lo fija', async () => {
		await verified();
		await accounts.requestPasswordReset({ email: EMAIL, remoteIp: null });
		expect(lastHtml()).toContain('<html lang="es">');

		await login('en');
		expect(rowOf()?.locale).toBe('en');
		await accounts.requestPasswordReset({ email: EMAIL, remoteIp: null });
		expect(lastHtml()).toContain('<html lang="en">');
	});

	it('sin indicación del navegador, o con un idioma no activo, sigue sin determinar', async () => {
		await verified();

		await login();
		await login('fr');

		expect(rowOf()?.locale).toBeNull();
	});

	it('no sobrescribe el idioma que ya tiene, ni el elegido en el perfil', async () => {
		const userId = await verified({ locale: 'es' });
		await login('en');
		expect(rowOf()?.locale).toBe('es');

		expect(accounts.setLocale(userId, 'en')).toBe(true);
		await login('es');
		expect(rowOf()?.locale).toBe('en');
	});

	it('el login de una app lo fija con su `Accept-Language`', async () => {
		await verifiedAccount(fixture);

		await accounts.loginFromApp(appLogin({ localeHint: 'en' }));

		expect(rowOf()?.locale).toBe('en');
	});

	it('el login por navegador lo fija al permitir la app', async () => {
		setBrowserLogin(fixture.database.db, 'secretario', { enabled: true });
		const userId = await verified();
		const started = accounts.startAuthorization({
			query: authorizeParams(newPkce()),
			remoteIp: null
		});
		if (started.kind !== 'started') throw new Error(started.reason);

		accounts.approveAuthorization({
			requestId: started.requestId,
			userId,
			acceptedTerms: true,
			remoteIp: null,
			localeHint: 'en'
		});

		expect(rowOf()?.locale).toBe('en');
	});

	it('la sesión lleva el idioma de la cuenta', async () => {
		await verified({ locale: 'en' });
		const { token } = await accounts.loginFromApp(appLogin());

		const session = await accounts.readSession(bearer(token));

		expect(sessionUserOf(session?.user)?.locale).toBe('en');
	});
});

describe('cambio en el perfil', () => {
	it('rechaza un idioma no activo, o cualquiera si solo hay uno', async () => {
		const userId = await verified({ locale: 'en' });

		expect(accounts.setLocale(userId, 'fr')).toBe(false);
		enabled = ['es'];
		expect(accounts.setLocale(userId, 'es')).toBe(false);

		expect(rowOf()?.locale).toBe('en');
	});

	it('[BE-FR-121] los avisos salen en el idioma de la cuenta, aunque se pidan desde otro', async () => {
		const userId = await verified({ locale: 'es' });
		accounts.setLocale(userId, 'en');

		await accounts.requestPasswordReset({ email: EMAIL, remoteIp: null });

		expect(lastHtml()).toContain('<html lang="en">');
	});
});
