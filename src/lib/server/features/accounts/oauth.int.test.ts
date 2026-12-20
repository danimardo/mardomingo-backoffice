// Login por navegador (spec 003) contra SQLite real: inicio, confirmación, canje y todas las pruebas de ataque de la historia 4
// (T013–T015, T022, T024–T027, T029–T034). Los valores son sintéticos; el reloj se mueve a mano para probar las caducidades.
import { eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AppError } from '$lib/server/shared/errors';
import { toEpochMs, type EpochMs } from '$lib/shared/time';
import {
	EMAIL,
	IP,
	accountsFixture,
	registration,
	type AccountsFixture
} from '../../../../../tests/builders/accounts';
import { appLogin, bearer, verifiedAccount } from '../../../../../tests/builders/app-session';
import {
	authorizeParams,
	newPkce,
	setBrowserLogin,
	type Pkce
} from '../../../../../tests/builders/desktop-client';
import { eventsNamed } from '../../../../../tests/builders/fake-logger';
import { SEEDED_APP_ID } from '../../../../../tests/setup/integration.global-setup';
import { legalDocuments } from '../legal/schema';
import { invalidateSettings } from '../apps/config.cache';
import { blockAccount } from './service';
import { createAccounts, type Accounts } from './index';
import { authRateLimits, oauthAuthorizations, session, user } from './schema';

let fixture: AccountsFixture;
let accounts: Accounts;
let current: number;
let userId: string;

function movingClock() {
	return {
		now: (): EpochMs => toEpochMs(current),
		today: () => fixture.config.clock.today()
	};
}

beforeEach(async () => {
	fixture = accountsFixture();
	current = Date.now();
	accounts = createAccounts({ ...fixture.config, clock: movingClock() });
	setBrowserLogin(fixture.database.db, 'secretario', { enabled: true });
	await verifiedAccount(fixture);
	const row = db().select({ id: user.id }).from(user).where(eq(user.email, EMAIL)).get();
	if (row === undefined) throw new Error('falta la cuenta de prueba');
	userId = row.id;
});

afterEach(() => {
	fixture.close();
});

function db() {
	return fixture.database.db;
}

interface Started {
	readonly requestId: string;
	readonly pkce: Pkce;
	readonly params: Record<string, string>;
}

function start(
	overrides: Parameters<typeof authorizeParams>[1] = {},
	ip: string | null = IP
): Started {
	const pkce = newPkce();
	const params = authorizeParams(pkce, overrides);
	const result = accounts.startAuthorization({ query: params, remoteIp: ip });
	if (result.kind !== 'started') throw new Error(`no se inició: ${result.reason}`);
	return { requestId: result.requestId, pkce, params };
}

function approve(started: Started, acceptedTerms = true) {
	return accounts.approveAuthorization({
		requestId: started.requestId,
		userId,
		acceptedTerms,
		remoteIp: IP
	});
}

/** Inicio + «Permitir»: devuelve el código y el estado de la redirección. */
function authorize(overrides: Parameters<typeof authorizeParams>[1] = {}) {
	const started = start(overrides);
	const approved = approve(started);
	if (approved.kind !== 'approved') throw new Error(`no se aprobó: ${approved.kind}`);
	const target = new URL(approved.redirectTo);
	return {
		started,
		code: target.searchParams.get('code') ?? '',
		state: target.searchParams.get('state') ?? '',
		target
	};
}

function redeem(
	flow: { started: Started; code: string },
	overrides: Partial<Parameters<Accounts['redeemAuthorization']>[0]> = {}
) {
	return accounts.redeemAuthorization({
		code: flow.code,
		verifier: flow.started.pkce.verifier,
		redirectUri: flow.started.params.redirect_uri ?? '',
		appId: SEEDED_APP_ID,
		appVersion: '4.0.0',
		deviceName: 'Portátil',
		remoteIp: IP,
		...overrides
	});
}

function invalidGrant(work: () => unknown): AppError {
	try {
		work();
	} catch (error) {
		if (error instanceof AppError) return error;
		throw error;
	}
	throw new Error('se esperaba INVALID_GRANT');
}

function rows() {
	return db().select().from(oauthAuthorizations).all();
}

describe('inicio de la autorización (T013, T029)', () => {
	it('[BE-FR-98/CA1] crea una solicitud pendiente y guarda solo el resumen del identificador', () => {
		const started = start();
		const [row] = rows();
		expect(row).toMatchObject({ status: 'pending', intent: 'login', appId: SEEDED_APP_ID });
		expect(JSON.stringify(row)).not.toContain(started.requestId);
		expect(row?.expiresAt).toBe(current + 600_000);
		expect(eventsNamed(fixture.logger, 'accounts.oauth.authorize_started')).toHaveLength(1);
		expect(accounts.authorizationOf(started.requestId)?.deviceName).toBe('Equipo Secretario A1B2');
	});

	it('guarda el retorno de [::1] y limpia el nombre de equipo', () => {
		start({
			redirect_uri: 'http://[::1]:50000/callback',
			device_name: '  Mi\u0000 PC\u202e \n ' + 'x'.repeat(100)
		});
		const [row] = rows();
		expect(row?.redirectUri).toBe('http://[::1]:50000/callback');
		expect(row?.deviceName?.length).toBeLessThanOrEqual(64);
		expect(row?.deviceName).not.toMatch(/\p{C}/u);
	});

	it.each([
		['retorno no loopback', { redirect_uri: 'https://evil.example/callback' }],
		['localhost', { redirect_uri: 'http://localhost:49731/callback' }],
		['https', { redirect_uri: 'https://127.0.0.1:49731/callback' }],
		['puerto bajo', { redirect_uri: 'http://127.0.0.1:80/callback' }],
		['camino distinto', { redirect_uri: 'http://127.0.0.1:49731/otro' }],
		['sin state', { state: undefined }],
		['state corto', { state: 'abc' }],
		['sin desafío', { code_challenge: undefined }],
		['método plain', { code_challenge_method: 'plain' }],
		['desafío mal formado', { code_challenge: 'corto' }],
		['response_type distinto', { response_type: 'token' }],
		['app desconocida', { client_id: 'no-existe' }]
	])('rechaza sin crear solicitud: %s', (_name, overrides) => {
		const result = accounts.startAuthorization({
			query: authorizeParams(newPkce(), overrides),
			remoteIp: IP
		});
		expect(result.kind).toBe('rejected');
		expect(rows()).toHaveLength(0);
	});

	it('una app con el flujo desactivado o deshabilitada no inicia solicitudes', () => {
		setBrowserLogin(db(), 'secretario', { enabled: false });
		expect(
			accounts.startAuthorization({ query: authorizeParams(newPkce()), remoteIp: IP })
		).toEqual({
			kind: 'rejected',
			reason: 'flow_disabled'
		});
		setBrowserLogin(db(), 'secretario', { enabled: true });
		fixture.database.sqlite
			.prepare("UPDATE apps SET status = 'disabled' WHERE slug = 'secretario'")
			.run();
		expect(
			accounts.startAuthorization({ query: authorizeParams(newPkce()), remoteIp: IP })
		).toEqual({
			kind: 'rejected',
			reason: 'app_disabled'
		});
		expect(rows()).toHaveLength(0);
	});

	it('el camino de retorno es el que fija la app', () => {
		setBrowserLogin(db(), 'secretario', { enabled: true, redirectPath: '/auth/ok' });
		const bad = accounts.startAuthorization({ query: authorizeParams(newPkce()), remoteIp: IP });
		expect(bad).toEqual({ kind: 'rejected', reason: 'redirect_invalid' });
		start({ redirect_uri: 'http://127.0.0.1:49731/auth/ok' });
		expect(rows()).toHaveLength(1);
	});

	it('una solicitud caducada (10 min) ya no se puede ver ni aprobar', () => {
		const started = start();
		current += 600_000;
		expect(accounts.authorizationOf(started.requestId)).toBeUndefined();
		expect(approve(started)).toEqual({ kind: 'gone' });
		expect(accounts.denyAuthorization(started.requestId)).toEqual({ kind: 'gone' });
	});
});

describe('confirmación (T014, T022, T024–T027)', () => {
	it('[BE-FR-98/CA2] «Permitir» devuelve el retorno con código y state, y guarda solo el resumen del código', () => {
		const flow = authorize({ state: 'estado-0123456789' });
		expect(flow.target.origin + flow.target.pathname).toBe('http://127.0.0.1:49731/callback');
		expect(flow.code).toMatch(/^[A-Za-z0-9_-]{43}$/);
		expect(flow.state).toBe('estado-0123456789');
		const [row] = rows();
		expect(row).toMatchObject({ status: 'approved', userId });
		expect(row?.codeExpiresAt).toBe(current + 60_000);
		expect(JSON.stringify(row)).not.toContain(flow.code);
		expect(eventsNamed(fixture.logger, 'accounts.oauth.approved')).toHaveLength(1);
	});

	it('mirar la confirmación no concede nada: sin «Permitir» no hay código', () => {
		const started = start();
		accounts.authorizationOf(started.requestId);
		accounts.authorizationOf(started.requestId);
		expect(rows()[0]).toMatchObject({ status: 'pending', codeHash: null, userId: null });
	});

	it('«Cancelar» devuelve access_denied con el state y deja la solicitud denegada, sin código', () => {
		const started = start({ state: 'estado-0123456789' });
		const result = accounts.denyAuthorization(started.requestId);
		expect(result).toEqual({
			kind: 'denied',
			redirectTo: 'http://127.0.0.1:49731/callback?error=access_denied&state=estado-0123456789'
		});
		expect(rows()[0]).toMatchObject({ status: 'denied', codeHash: null });
		expect(approve(started)).toEqual({ kind: 'gone' });
		expect(eventsNamed(fixture.logger, 'accounts.oauth.denied')).toHaveLength(1);
	});

	it('una solicitud aprobada no se aprueba dos veces (el segundo «Permitir» no da otro código)', () => {
		const started = start();
		expect(approve(started).kind).toBe('approved');
		expect(approve(started)).toEqual({ kind: 'gone' });
	});

	it('una cuenta sin verificar no obtiene código y la verificación posterior no reanuda la solicitud', async () => {
		await fixture.accounts.register(registration({ email: 'nueva@ejemplo.es' }));
		const other = db()
			.select({ id: user.id })
			.from(user)
			.where(eq(user.email, 'nueva@ejemplo.es'))
			.get();
		const started = start();
		const result = accounts.approveAuthorization({
			requestId: started.requestId,
			userId: other?.id ?? '',
			acceptedTerms: true,
			remoteIp: IP
		});
		expect(result).toEqual({ kind: 'rejected', reason: 'not_verified' });
		expect(rows()[0]).toMatchObject({ status: 'pending', codeHash: null });
	});

	it('[BE-FR-98/CA3] una cuenta bloqueada no obtiene código', () => {
		blockAccount(fixture.config, { userId, reason: 'chargeback' });
		const started = start();
		expect(approve(started)).toEqual({ kind: 'rejected', reason: 'blocked' });
		expect(rows()[0]?.status).toBe('pending');
	});

	it('con documentos legales pendientes exige la casilla y los acepta antes de emitir el código', () => {
		db()
			.insert(legalDocuments)
			.values({
				id: 'ldoc_terms_nueva',
				document: 'terms',
				version: '2027-01-01',
				content: 'Texto nuevo de prueba.',
				contentHash: 'a'.repeat(64),
				requiresReacceptance: true,
				publishedAt: toEpochMs(current - 1000),
				createdBy: null,
				createdAt: toEpochMs(current - 1000)
			})
			.run();
		const started = start();
		expect(accounts.pendingDocumentsOf(userId)).toEqual([
			{ document: 'terms', version: '2027-01-01' }
		]);
		const refused = approve(started, false);
		expect(refused).toEqual({
			kind: 'terms_required',
			pending: [{ document: 'terms', version: '2027-01-01' }]
		});
		expect(rows()[0]?.status).toBe('pending');
		expect(approve(started, true).kind).toBe('approved');
		expect(accounts.pendingDocumentsOf(userId)).toEqual([]);
	});
});

describe('canje correcto (T015, T035)', () => {
	it('[BE-FR-99/CA1] devuelve la misma respuesta que /auth/login y una sesión de app válida', async () => {
		const flow = authorize();
		const issued = redeem(flow);
		const login = await accounts.loginFromApp(appLogin());
		expect(Object.keys(issued).sort()).toEqual(Object.keys(login).sort());
		expect(issued.user).toEqual(login.user);
		expect(issued.pendingAcceptances).toEqual(login.pendingAcceptances);
		expect(Number.isNaN(Date.parse(issued.expiresAt))).toBe(false);

		const row = db().select().from(session).where(eq(session.token, issued.token)).get();
		expect(row).toMatchObject({
			userId,
			appId: SEEDED_APP_ID,
			deviceName: 'Portátil',
			appVersion: '4.0.0'
		});
		expect(rows()[0]).toMatchObject({ status: 'redeemed', sessionId: row?.id });
		const read = await accounts.readSession(bearer(issued.token));
		expect(read?.user.id).toBe(userId);
		expect(eventsNamed(fixture.logger, 'accounts.oauth.token_issued')).toHaveLength(1);
		expect(
			eventsNamed(fixture.logger, 'accounts.login.succeeded').map((event) => event.fields)
		).toContainEqual({ status: 'browser' });
	});

	it('sin X-Device-Name usa el nombre de equipo de la solicitud', () => {
		const flow = authorize({ device_name: 'Equipo de la solicitud' });
		const issued = redeem(flow, { deviceName: null });
		const row = db().select().from(session).where(eq(session.token, issued.token)).get();
		expect(row?.deviceName).toBe('Equipo de la solicitud');
	});

	it('el cierre de sesión y el panel tratan la sesión como cualquier sesión de app', async () => {
		const issued = redeem(authorize());
		await accounts.logout(bearer(issued.token));
		expect(await accounts.readSession(bearer(issued.token))).toBeNull();
	});

	it('30 días de sesión deslizante desde la emisión', () => {
		const issued = redeem(authorize());
		expect(Date.parse(issued.expiresAt)).toBe(current + 30 * 86_400_000);
	});
});

describe('rechazos del canje (T030, T031)', () => {
	const GRANT_MESSAGE = 'INVALID_GRANT';

	function expectGrantError(work: () => unknown): void {
		const error = invalidGrant(work);
		expect(error.code).toBe(GRANT_MESSAGE);
		expect(error.status).toBe(400);
		expect(error.details).toEqual({});
	}

	it('un código desconocido', () => {
		const flow = authorize();
		expectGrantError(() => redeem({ ...flow, code: 'A'.repeat(43) }));
	});

	it('[BE-FR-99/CA2] el código repetido falla y revoca la sesión emitida con él', async () => {
		const flow = authorize();
		const first = redeem(flow);
		expectGrantError(() => redeem(flow));
		expect(await accounts.readSession(bearer(first.token))).toBeNull();
		expect(rows()[0]?.status).toBe('revoked');
		const replayed = eventsNamed(fixture.logger, 'accounts.oauth.code_replayed');
		expect(replayed).toHaveLength(1);
		expect(replayed[0]?.fields).toMatchObject({ count: 1 });
	});

	it('un código caducado (61 s)', () => {
		const flow = authorize();
		current += 61_000;
		expectGrantError(() => redeem(flow));
		expect(db().select().from(session).where(eq(session.appId, SEEDED_APP_ID)).all()).toHaveLength(
			0
		);
	});

	it('un código en su último segundo todavía vale', () => {
		const flow = authorize();
		current += 59_999;
		expect(redeem(flow).token.length).toBeGreaterThan(20);
	});

	it('un verificador incorrecto falla e invalida la solicitud: ni el verificador bueno la recupera', () => {
		const flow = authorize();
		expectGrantError(() => redeem(flow, { verifier: newPkce().verifier }));
		expect(rows()[0]?.status).toBe('revoked');
		expectGrantError(() => redeem(flow));
	});

	it('un retorno distinto invalida la solicitud', () => {
		const flow = authorize();
		expectGrantError(() => redeem(flow, { redirectUri: 'http://127.0.0.1:49732/callback' }));
		expect(rows()[0]?.status).toBe('revoked');
		expectGrantError(() => redeem(flow));
	});

	it('un código de otra app falla', () => {
		const flow = authorize();
		const other = 'app_otra_app_de_prueba';
		expectGrantError(() => redeem(flow, { appId: other }));
		expect(rows()[0]?.status).toBe('revoked');
	});

	it('un código de una solicitud cancelada o pendiente no existe', () => {
		const started = start();
		accounts.denyAuthorization(started.requestId);
		expectGrantError(() => redeem({ started, code: 'B'.repeat(43) }));
	});

	it('todos los fallos son indistinguibles: mismo código, estado, mensaje y detalles', () => {
		const causes: Array<() => unknown> = [
			() => redeem({ ...authorize(), code: 'C'.repeat(43) }),
			() => {
				const flow = authorize();
				current += 61_000;
				return redeem(flow);
			},
			() => redeem(authorize(), { verifier: newPkce().verifier }),
			() => redeem(authorize(), { redirectUri: 'http://127.0.0.1:49999/callback' })
		];
		const errors = causes.map((cause) => invalidGrant(cause));
		const [first, ...rest] = errors;
		for (const error of rest) {
			expect(error.code).toBe(first?.code);
			expect(error.status).toBe(first?.status);
			expect(error.details).toEqual(first?.details);
			expect(error.message).toBe(first?.message);
		}
	});
});

describe('carreras y estado de la cuenta (T015, T034)', () => {
	it('dos canjes seguidos del mismo código emiten una sola sesión', () => {
		const flow = authorize();
		const before = db().select().from(session).all().length;
		redeem(flow);
		invalidGrant(() => redeem(flow));
		const after = db().select().from(session).all().length;
		// La sesión del primer canje se revoca al detectar el segundo: nunca quedan dos.
		expect(after).toBe(before);
	});

	it('una cuenta bloqueada entre la aprobación y el canje no obtiene sesión (ACCOUNT_BLOCKED)', () => {
		const flow = authorize();
		blockAccount(fixture.config, { userId, reason: 'chargeback' });
		const error = invalidGrant(() => redeem(flow));
		expect(error.code).toBe('ACCOUNT_BLOCKED');
		expect(rows()[0]?.status).toBe('revoked');
	});

	it('una app deshabilitada entre la aprobación y el canje responde APP_DISABLED', () => {
		const flow = authorize();
		fixture.database.sqlite
			.prepare("UPDATE apps SET status = 'disabled' WHERE slug = 'secretario'")
			.run();
		expect(invalidGrant(() => redeem(flow)).code).toBe('APP_DISABLED');
	});

	it('con el flujo desactivado entre ambos pasos, el canje es INVALID_GRANT', () => {
		const flow = authorize();
		setBrowserLogin(db(), 'secretario', { enabled: false });
		expect(invalidGrant(() => redeem(flow)).code).toBe('INVALID_GRANT');
	});
});

describe('límites (T032)', () => {
	it('la solicitud 21 de la misma IP en un minuto da RATE_LIMITED con Retry-After', () => {
		for (let i = 0; i < 20; i += 1) {
			accounts.startAuthorization({ query: authorizeParams(newPkce()), remoteIp: IP });
		}
		const error = invalidGrant(() =>
			accounts.startAuthorization({ query: authorizeParams(newPkce()), remoteIp: IP })
		);
		expect(error.code).toBe('RATE_LIMITED');
		expect(error.details.retryAfterSeconds).toBeGreaterThan(0);
		// Otra IP no se ve afectada y, pasado el minuto, la ventana se renueva.
		expect(
			accounts.startAuthorization({ query: authorizeParams(newPkce()), remoteIp: '198.51.100.9' })
				.kind
		).toBe('started');
		current += 60_001;
		expect(
			accounts.startAuthorization({ query: authorizeParams(newPkce()), remoteIp: IP }).kind
		).toBe('started');
	});

	it('[BE-FR-100/CA1] el umbral sale del ajuste y no de una constante', () => {
		db().update(authRateLimits).set({ count: 0 }).run();
		fixture.database.sqlite
			.prepare("UPDATE settings SET value = '5' WHERE key = 'oauth_authorize_per_ip_minute'")
			.run();
		invalidateSettings(db());
		accounts = createAccounts({ ...fixture.config, clock: movingClock() });
		for (let i = 0; i < 5; i += 1) {
			expect(
				accounts.startAuthorization({ query: authorizeParams(newPkce()), remoteIp: IP }).kind
			).toBe('started');
		}
		expect(
			invalidGrant(() =>
				accounts.startAuthorization({ query: authorizeParams(newPkce()), remoteIp: IP })
			).code
		).toBe('RATE_LIMITED');
	});

	it('el canje fallido 11 de la misma IP y app da RATE_LIMITED; uno correcto no cuenta', () => {
		const good = authorize();
		for (let i = 0; i < 10; i += 1) {
			invalidGrant(() => redeem({ ...good, code: 'D'.repeat(43) }));
		}
		const error = invalidGrant(() => redeem({ ...good, code: 'D'.repeat(43) }));
		expect(error.code).toBe('RATE_LIMITED');
		expect(error.details.retryAfterSeconds).toBeGreaterThan(0);
		// Ni siquiera el canje correcto pasa mientras dura el bloqueo de esa IP y app.
		expect(invalidGrant(() => redeem(good)).code).toBe('RATE_LIMITED');
		// Otra IP sigue pudiendo canjear y, pasados 15 minutos, también esta.
		expect(redeem(good, { remoteIp: '198.51.100.9' }).token.length).toBeGreaterThan(20);
	});

	it('un canje correcto no suma fallos', () => {
		for (let i = 0; i < 15; i += 1) redeem(authorize());
		const counters = db()
			.select()
			.from(authRateLimits)
			.where(eq(authRateLimits.scope, 'oauth_token'))
			.all();
		expect(counters).toHaveLength(0);
	});
});

describe('sin secretos en los registros (T033)', () => {
	it('[BE-FR-100/CA2] ningún evento del flujo completo ni de los rechazos contiene código, state, verificador, token ni retorno', () => {
		const flow = authorize({ state: 'estado-secreto-0123456789' });
		const issued = redeem(flow);
		invalidGrant(() => redeem(flow));
		const other = authorize();
		invalidGrant(() => redeem(other, { verifier: newPkce().verifier }));
		accounts.startAuthorization({
			query: authorizeParams(newPkce(), { redirect_uri: 'https://evil.example/cb' }),
			remoteIp: IP
		});

		const dump = JSON.stringify(fixture.logger.events);
		for (const secret of [
			flow.code,
			other.code,
			flow.started.pkce.verifier,
			flow.started.pkce.challenge,
			flow.started.requestId,
			'estado-secreto-0123456789',
			issued.token,
			'127.0.0.1:49731',
			'evil.example'
		]) {
			expect(dump, secret).not.toContain(secret);
		}
		const oauthEvents = fixture.logger.events.filter((e) => e.event.startsWith('accounts.oauth.'));
		expect(oauthEvents.length).toBeGreaterThan(4);
		for (const event of oauthEvents) {
			expect(
				Object.keys(event.fields).every((key) =>
					['appId', 'reason', 'intent', 'count'].includes(key)
				)
			).toBe(true);
		}
	});
});

describe('solicitud sin canjear', () => {
	it('no crea ninguna sesión', () => {
		const before = db().select().from(session).all().length;
		authorize();
		expect(db().select().from(session).all()).toHaveLength(before);
		expect(rows()[0]?.status).toBe('approved');
	});
});
