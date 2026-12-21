// Sesión emitida por el canje del login por navegador (spec 003, T035, T036; OA-FR-09): se comporta como cualquier sesión de
// app. Se cierra con el logout y desde el panel, caduca a los 30 días sin renovarse, y la cierran el cambio de contraseña, el
// bloqueo y el borrado de la cuenta; este último elimina además sus autorizaciones.
import { eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { toEpochMs, type EpochMs } from '$lib/shared/time';
import {
	EMAIL,
	IP,
	PASSWORD,
	accountsFixture,
	type AccountsFixture
} from '../../../../../tests/builders/accounts';
import { appLogin, bearer, verifiedAccount } from '../../../../../tests/builders/app-session';
import {
	authorizeParams,
	newPkce,
	setBrowserLogin
} from '../../../../../tests/builders/desktop-client';
import { SEEDED_APP_ID } from '../../../../../tests/setup/integration.global-setup';
import { closeOtherSession } from './close-session';
import { createAccounts, type Accounts } from './index';
import { oauthAuthorizations, session, user } from './schema';
import { blockAccount } from './service';

let fixture: AccountsFixture;
let accounts: Accounts;
let current: number;
let userId: string;

beforeEach(async () => {
	fixture = accountsFixture();
	current = Date.now();
	accounts = createAccounts({
		...fixture.config,
		clock: { now: (): EpochMs => toEpochMs(current), today: () => fixture.config.clock.today() }
	});
	setBrowserLogin(fixture.database.db, 'secretario', { enabled: true });
	await verifiedAccount(fixture);
	const row = fixture.database.db
		.select({ id: user.id })
		.from(user)
		.where(eq(user.email, EMAIL))
		.get();
	if (row === undefined) throw new Error('falta la cuenta de prueba');
	userId = row.id;
});

afterEach(() => {
	fixture.close();
});

/** Una sesión de navegador completa: inicio, «Permitir» y canje. */
function browserSession(deviceName = 'Portátil de prueba') {
	const pkce = newPkce();
	const params = authorizeParams(pkce, { device_name: deviceName });
	const started = accounts.startAuthorization({ query: params, remoteIp: IP });
	if (started.kind !== 'started') throw new Error('no se inició');
	const approved = accounts.approveAuthorization({
		requestId: started.requestId,
		userId,
		acceptedTerms: true,
		remoteIp: IP
	});
	if (approved.kind !== 'approved') throw new Error('no se aprobó');
	const code = new URL(approved.redirectTo).searchParams.get('code') ?? '';
	return accounts.redeemAuthorization({
		code,
		verifier: pkce.verifier,
		redirectUri: params.redirect_uri ?? '',
		appId: SEEDED_APP_ID,
		appVersion: '4.2.0',
		deviceName: null,
		remoteIp: IP
	});
}

const rowOf = (token: string) =>
	fixture.database.db.select().from(session).where(eq(session.token, token)).get();

describe('la sesión por navegador es una sesión de app más', () => {
	it('aparece en el panel con el equipo y la versión, y el cierre desde el panel invalida el token', async () => {
		const issued = browserSession('Equipo del panel');
		const row = rowOf(issued.token);
		expect(row).toMatchObject({
			deviceName: 'Equipo del panel',
			appVersion: '4.2.0',
			appId: SEEDED_APP_ID
		});
		const listed = (await import('./sessions')).sessionsOf(
			fixture.database.db,
			userId,
			toEpochMs(current)
		);
		expect(
			listed.some((item) => item.id === row?.id && item.deviceName === 'Equipo del panel')
		).toBe(true);

		expect(
			closeOtherSession(fixture.config, {
				userId,
				sessionId: row?.id ?? '',
				currentSessionId: null
			})
		).toBe('closed');
		expect(await accounts.readSession(bearer(issued.token))).toBeNull();
	});

	it('el logout con el Bearer la cierra', async () => {
		const issued = browserSession();
		expect(await accounts.readSession(bearer(issued.token))).not.toBeNull();
		await accounts.logout(bearer(issued.token));
		expect(await accounts.readSession(bearer(issued.token))).toBeNull();
	});

	it('dura 30 días desde la emisión y deja de valer cuando caduca', async () => {
		const issued = browserSession();
		expect(rowOf(issued.token)?.expiresAt.getTime()).toBe(current + 30 * 86_400_000);
		fixture.database.db
			.update(session)
			.set({ expiresAt: new Date(Date.now() - 1000) })
			.where(eq(session.token, issued.token))
			.run();
		expect(await accounts.readSession(bearer(issued.token))).toBeNull();
	});
});

describe('revocación y borrado (T036)', () => {
	it('un cambio de contraseña desde otra sesión cierra la de navegador', async () => {
		const issued = browserSession();
		const other = await accounts.loginFromApp(appLogin());

		const result = await accounts.changePassword(bearer(other.token), {
			currentPassword: PASSWORD,
			newPassword: 'otra-contraseña-larga-456',
			remoteIp: IP
		});

		expect(result).toBe('changed');
		expect(await accounts.readSession(bearer(issued.token))).toBeNull();
	});

	it('el bloqueo de la cuenta cierra la sesión de navegador', async () => {
		const issued = browserSession();
		blockAccount(fixture.config, { userId, reason: 'chargeback' });
		expect(await accounts.readSession(bearer(issued.token))).toBeNull();
	});

	it('[BE-FR-99/CA2] el borrado de la cuenta cierra la sesión y elimina sus autorizaciones', async () => {
		const issued = browserSession();
		expect(fixture.database.db.select().from(oauthAuthorizations).all()).toHaveLength(1);

		accounts.revokeAllSessions(userId);
		accounts.anonymizeUser(userId);

		expect(await accounts.readSession(bearer(issued.token))).toBeNull();
		expect(fixture.database.db.select().from(oauthAuthorizations).all()).toHaveLength(0);
	});

	it('la clave foránea hacia el usuario es en cascada (la purga de cuentas sin verificar también las borra)', () => {
		const foreignKeys = fixture.database.sqlite
			.prepare<[], { table: string; on_delete: string }>(
				'PRAGMA foreign_key_list(oauth_authorizations)'
			)
			.all();
		expect(foreignKeys.find((key) => key.table === 'user')?.on_delete).toBe('CASCADE');
		expect(foreignKeys.find((key) => key.table === 'apps')?.on_delete).toBe('RESTRICT');
	});
});

describe('purga de las autorizaciones (T038)', () => {
	it('[BE-FR-100/CA2] la retención diaria borra las de más de 24 h en cualquier estado y conserva las recientes', () => {
		browserSession();
		const db = fixture.database.db;
		const base = {
			appId: SEEDED_APP_ID,
			redirectUri: 'http://127.0.0.1:49731/callback',
			state: 'estado-de-prueba',
			codeChallenge: 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM',
			intent: 'login' as const
		};
		const old = toEpochMs(current - 25 * 3_600_000);
		db.insert(oauthAuthorizations)
			.values([
				{
					...base,
					id: 'viejo-pendiente',
					requestHash: 'h1',
					status: 'pending',
					expiresAt: old,
					createdAt: old
				},
				{
					...base,
					id: 'viejo-canjeado',
					requestHash: 'h2',
					status: 'redeemed',
					expiresAt: old,
					createdAt: old
				},
				{
					...base,
					id: 'viejo-revocado',
					requestHash: 'h3',
					status: 'revoked',
					expiresAt: old,
					createdAt: old
				}
			])
			.run();

		const purged = accounts.purgeAuthAttempts(toEpochMs(current - 24 * 3_600_000));

		expect(purged).toBeGreaterThanOrEqual(3);
		expect(db.select({ id: oauthAuthorizations.id }).from(oauthAuthorizations).all()).toHaveLength(
			1
		);
	});
});
