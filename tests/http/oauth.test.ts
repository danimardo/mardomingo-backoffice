// Login de apps de escritorio por el navegador contra el build (spec 003; T016, T018, T029, T032, T037; OA-FR-01 a OA-FR-04,
// OA-FR-07, OA-FR-08, OA-FR-12, OA-FR-14). Se activa el flujo para `secretario` en la base de la prueba y se restaura al terminar.
// Los códigos, verificadores y retornos son sintéticos. El flujo completo con navegador está en `e2e/oauth.spec.ts`.
import { createHash, randomBytes } from 'node:crypto';
import Database from 'better-sqlite3';
import { afterAll, beforeAll, beforeEach, describe, expect, inject, it } from 'vitest';
import { jsonOf, send } from './client';

const baseUrl = inject('httpBaseUrl');
const databasePath = inject('httpDatabasePath');
const port = new URL(baseUrl).port;
const webHost = `localhost:${port}`;
const apiHost = new URL(baseUrl).host;
const CHAT_USER_ID = 'usr_http_chat';
const REDIRECT = 'http://127.0.0.1:49731/callback';

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null;
}

function database<T>(work: (sqlite: Database.Database) => T): T {
	const sqlite = new Database(databasePath);
	try {
		return work(sqlite);
	} finally {
		sqlite.close();
	}
}

function authorizations(): number {
	return database((sqlite) => {
		const row: unknown = sqlite.prepare('SELECT COUNT(*) AS total FROM oauth_authorizations').get();
		return isRecord(row) && typeof row.total === 'number' ? row.total : -1;
	});
}

function setOverrides(value: string): void {
	database((sqlite) => {
		sqlite.prepare("UPDATE apps SET settings_overrides = ? WHERE slug = 'secretario'").run(value);
	});
}

function resetLimits(): void {
	database((sqlite) => {
		sqlite
			.prepare("DELETE FROM auth_rate_limits WHERE scope IN ('oauth_authorize', 'oauth_token')")
			.run();
	});
}

const challengeOf = (verifier: string): string =>
	createHash('sha256').update(verifier, 'ascii').digest('base64url');

function query(overrides: Record<string, string | undefined> = {}): string {
	const verifier = randomBytes(48).toString('base64url');
	const base: Record<string, string | undefined> = {
		response_type: 'code',
		client_id: 'secretario',
		redirect_uri: REDIRECT,
		state: randomBytes(12).toString('base64url'),
		code_challenge: challengeOf(verifier),
		code_challenge_method: 'S256',
		device_name: 'Equipo de prueba',
		...overrides
	};
	const params = new URLSearchParams();
	for (const [key, value] of Object.entries(base)) if (value !== undefined) params.set(key, value);
	return params.toString();
}

// `getClientAddress()` sale de `X-Forwarded-For` (un salto, como detrás del proxy): sin la cabecera no hay IP y no hay límite.
const authorize = (search: string, ip = '203.0.113.10') =>
	send(baseUrl, `/autorizar?${search}`, { host: webHost, headers: { 'x-forwarded-for': ip } });

let savedOverrides = '{}';

beforeAll(() => {
	savedOverrides = database((sqlite) => {
		const row: unknown = sqlite
			.prepare("SELECT settings_overrides AS value FROM apps WHERE slug = 'secretario'")
			.get();
		return isRecord(row) && typeof row.value === 'string' ? row.value : '{}';
	});
	setOverrides('{"browser_login_enabled":true}');
	resetLimits();
});

afterAll(() => {
	setOverrides(savedOverrides);
	resetLimits();
	database((sqlite) => {
		sqlite.prepare('DELETE FROM oauth_authorizations').run();
	});
});

beforeEach(() => {
	resetLimits();
});

describe('GET /autorizar', () => {
	it('[BE-FR-98/CA1] con una petición válida crea la solicitud[BE-FR-98/CA1]  y redirige 303 a /autorizar/<id> sin el desafío en la URL', async () => {
		const before = authorizations();
		const result = await authorize(query());

		expect(result.status).toBe(303);
		const location = String(result.headers.location);
		expect(location).toMatch(/^\/autorizar\/[A-Za-z0-9_-]{43}$/);
		expect(location).not.toContain('127.0.0.1');
		expect(location).not.toContain('code_challenge');
		expect(String(result.headers['cache-control'])).toContain('no-store');
		expect(authorizations()).toBe(before + 1);
	});

	it.each([
		['retorno no loopback', { redirect_uri: 'https://evil.example/callback' }],
		['localhost', { redirect_uri: 'http://localhost:49731/callback' }],
		['https', { redirect_uri: 'https://127.0.0.1:49731/callback' }],
		['0.0.0.0', { redirect_uri: 'http://0.0.0.0:49731/callback' }],
		['puerto bajo', { redirect_uri: 'http://127.0.0.1:80/callback' }],
		['camino distinto', { redirect_uri: 'http://127.0.0.1:49731/otro' }],
		['con consulta', { redirect_uri: 'http://127.0.0.1:49731/callback?x=1' }],
		['sin state', { state: undefined }],
		['sin desafío', { code_challenge: undefined }],
		['método plain', { code_challenge_method: 'plain' }],
		['app desconocida', { client_id: 'no-existe' }],
		['response_type token', { response_type: 'token' }]
	])('rechaza sin redirigir al retorno ni crear solicitud: %s', async (_name, overrides) => {
		const before = authorizations();
		const result = await authorize(query(overrides));

		expect(result.status).toBe(200);
		expect(result.headers.location).toBeUndefined();
		expect(result.text).toContain('No se puede iniciar sesión desde la app');
		expect(result.text).not.toContain('http-equiv="refresh"');
		expect(result.text).not.toMatch(/<a [^>]*href="[^"]*evil\.example/);
		expect(authorizations()).toBe(before);
	});

	it('[BE-FR-98/CA1] con el flujo desactivado en la app responde igual: nada se crea', async () => {
		setOverrides('{}');
		try {
			const before = authorizations();
			const result = await authorize(query());
			expect(result.status).toBe(200);
			expect(result.headers.location).toBeUndefined();
			expect(authorizations()).toBe(before);
		} finally {
			setOverrides('{"browser_login_enabled":true}');
		}
	});

	it('[BE-FR-100/CA1] la solicitud 21 de la misma IP en un minuto responde 429 con Retry-After', async () => {
		const ip = '203.0.113.50';
		for (let i = 0; i < 20; i += 1) await authorize(query(), ip);
		const result = await authorize(query(), ip);

		expect(result.status).toBe(429);
		expect(Number(result.headers['retry-after'])).toBeGreaterThan(0);
	});
});

describe('GET /autorizar/<id> y sus acciones', () => {
	it('sin sesión web redirige a entrar con el destino guardado', async () => {
		const started = await authorize(query());
		const location = String(started.headers.location);
		const result = await send(baseUrl, location, { host: webHost });

		expect(result.status).toBe(303);
		expect(String(result.headers.location)).toBe(
			`/login?redirectTo=${encodeURIComponent(location)}`
		);
	});

	it('con intención de registro y sin sesión redirige al registro de la app', async () => {
		const started = await authorize(query({ intent: 'register' }));
		const result = await send(baseUrl, String(started.headers.location), { host: webHost });

		expect(result.status).toBe(303);
		expect(String(result.headers.location)).toBe('/registro?app=secretario');
	});

	it('un identificador desconocido muestra la página de caducidad, sin redirigir', async () => {
		const result = await send(baseUrl, `/autorizar/${'A'.repeat(43)}`, { host: webHost });

		expect(result.status).toBe(200);
		expect(result.headers.location).toBeUndefined();
		expect(result.text).toContain('Esta autorización ha caducado');
	});

	it.each(['permitir', 'cancelar'])(
		'el POST de ?/%s sin Origin o desde otro origen se rechaza con 403 y no cambia la solicitud',
		async (action) => {
			const started = await authorize(query());
			const path = `${String(started.headers.location)}?/${action}`;
			const form = { 'content-type': 'application/x-www-form-urlencoded', accept: 'text/html' };
			const cookie = { cookie: 'better-auth.session_token=cookie-de-otra-web' };

			for (const headers of [
				{ ...form },
				{ ...form, origin: 'https://evil.example' },
				{ ...form, origin: `http://localhost:${port}.evil.example` },
				{ ...form, ...cookie, origin: 'null' }
			]) {
				const result = await send(baseUrl, path, {
					method: 'POST',
					host: webHost,
					headers,
					body: 'acceptTerms=on'
				});
				expect(result.status).toBe(403);
				expect(result.text).not.toContain('code=');
			}
			expect(
				database((sqlite) => {
					const row: unknown = sqlite
						.prepare("SELECT COUNT(*) AS total FROM oauth_authorizations WHERE status <> 'pending'")
						.get();
					return isRecord(row) ? row.total : -1;
				})
			).toBe(0);
		}
	);
});

const tokenBody = (overrides: Record<string, unknown> = {}) =>
	JSON.stringify({
		grant_type: 'authorization_code',
		code: randomBytes(32).toString('base64url'),
		code_verifier: randomBytes(48).toString('base64url'),
		redirect_uri: REDIRECT,
		...overrides
	});

const redeem = (body: string, headers: Record<string, string> = {}) =>
	send(baseUrl, '/api/v1/auth/token', {
		method: 'POST',
		host: apiHost,
		headers: {
			'content-type': 'application/json',
			accept: 'application/json',
			'x-app-id': 'secretario',
			'x-app-version': '4.0.0',
			'x-forwarded-for': '203.0.113.20',
			...headers
		},
		body
	});

function errorOf(text: string): { code: unknown; message: unknown; details: unknown } {
	const parsed: unknown = JSON.parse(text);
	const error = isRecord(parsed) ? parsed.error : undefined;
	if (!isRecord(error)) throw new Error('sin error en formato 7.1');
	return { code: error.code, message: error.message, details: error.details };
}

/** Inserta una solicitud aprobada para la cuenta de pruebas y devuelve su código y su verificador. */
function approvedGrant(): { code: string; verifier: string } {
	const code = randomBytes(32).toString('base64url');
	const verifier = randomBytes(48).toString('base64url');
	const now = Date.now();
	database((sqlite) => {
		const app: unknown = sqlite.prepare("SELECT id FROM apps WHERE slug = 'secretario'").get();
		if (!isRecord(app) || typeof app.id !== 'string') throw new Error('sin app secretario');
		sqlite
			.prepare(
				`INSERT INTO oauth_authorizations (id, request_hash, app_id, redirect_uri, state, code_challenge, intent, device_name,
				   user_id, status, code_hash, code_expires_at, expires_at, created_at)
				 VALUES (?, ?, ?, ?, 'estado-de-prueba', ?, 'login', 'Equipo HTTP', ?, 'approved', ?, ?, ?, ?)`
			)
			.run(
				`oa_${randomBytes(6).toString('hex')}`,
				createHash('sha256').update(randomBytes(8)).digest('hex'),
				app.id,
				REDIRECT,
				challengeOf(verifier),
				CHAT_USER_ID,
				createHash('sha256').update(code, 'utf8').digest('hex'),
				now + 60_000,
				now + 600_000,
				now
			);
	});
	return { code, verifier };
}

describe('POST /api/v1/auth/token', () => {
	it('[BE-FR-99/CA1] [BE-FR-99/CA2] canjea un código válido por una sesión de app que sirve en /me, y no se puede reutilizar', async () => {
		const grant = approvedGrant();
		const body = tokenBody({ code: grant.code, code_verifier: grant.verifier });

		const first = await redeem(body, { 'x-device-name': 'Portátil HTTP' });
		expect(first.status).toBe(200);
		expect(String(first.headers['cache-control'])).toContain('no-store');
		const issued = jsonOf(first);
		if (!isRecord(issued) || typeof issued.token !== 'string') throw new Error('sin token');
		expect(Object.keys(issued).sort()).toEqual([
			'expiresAt',
			'pendingAcceptances',
			'token',
			'user'
		]);

		const me = await send(baseUrl, '/api/v1/me', {
			host: apiHost,
			headers: {
				accept: 'application/json',
				'x-app-id': 'secretario',
				'x-app-version': '4.0.0',
				authorization: `Bearer ${issued.token}`
			}
		});
		expect(me.status).toBe(200);

		// Reutilizar el código: INVALID_GRANT y se revoca la sesión que emitió.
		const second = await redeem(body);
		expect(second.status).toBe(400);
		expect(errorOf(second.text).code).toBe('INVALID_GRANT');
		const meAfter = await send(baseUrl, '/api/v1/me', {
			host: apiHost,
			headers: {
				accept: 'application/json',
				'x-app-id': 'secretario',
				'x-app-version': '4.0.0',
				authorization: `Bearer ${issued.token}`
			}
		});
		expect(meAfter.status).toBe(401);
	});

	it('todos los fallos del código responden lo mismo (código desconocido y verificador incorrecto)', async () => {
		const grant = approvedGrant();
		const unknown = await redeem(tokenBody());
		const wrongVerifier = await redeem(tokenBody({ code: grant.code }));

		expect(unknown.status).toBe(400);
		expect(wrongVerifier.status).toBe(400);
		const [a, b] = [errorOf(unknown.text), errorOf(wrongVerifier.text)];
		expect(a.code).toBe('INVALID_GRANT');
		expect(b).toEqual(a);
		// Tras fallar el verificador la solicitud queda invalidada: ni el verificador bueno la recupera.
		const retry = await redeem(tokenBody({ code: grant.code, code_verifier: grant.verifier }));
		expect(errorOf(retry.text).code).toBe('INVALID_GRANT');
	});

	it('un retorno distinto es INVALID_GRANT', async () => {
		const grant = approvedGrant();
		const result = await redeem(
			tokenBody({
				code: grant.code,
				code_verifier: grant.verifier,
				redirect_uri: 'http://127.0.0.1:49999/callback'
			})
		);
		expect(errorOf(result.text).code).toBe('INVALID_GRANT');
	});

	it('la forma inválida es VALIDATION_ERROR y un campo de más también', async () => {
		const bad = await redeem(tokenBody({ code: 'corto' }));
		expect(bad.status).toBe(400);
		expect(errorOf(bad.text).code).toBe('VALIDATION_ERROR');
		const extra = await redeem(tokenBody({ client_secret: 'x' }));
		expect(errorOf(extra.text).code).toBe('VALIDATION_ERROR');
		const grantType = await redeem(tokenBody({ grant_type: 'password' }));
		expect(errorOf(grantType.text).code).toBe('VALIDATION_ERROR');
	});

	it('sin X-App-Id o con una app desconocida responde UNKNOWN_APP', async () => {
		const missing = await send(baseUrl, '/api/v1/auth/token', {
			method: 'POST',
			host: apiHost,
			headers: { 'content-type': 'application/json', accept: 'application/json' },
			body: tokenBody()
		});
		expect(errorOf(missing.text).code).toBe('UNKNOWN_APP');
		const unknown = await redeem(tokenBody(), { 'x-app-id': 'no-existe' });
		expect(errorOf(unknown.text).code).toBe('UNKNOWN_APP');
	});

	it('solo admite POST', async () => {
		const result = await send(baseUrl, '/api/v1/auth/token', {
			host: apiHost,
			headers: { accept: 'application/json', 'x-app-id': 'secretario' }
		});
		expect(result.status).toBe(405);
	});

	it('[BE-FR-100/CA1] el canje fallido 11 de la misma IP y app responde 429 con Retry-After', async () => {
		const ip = { 'x-forwarded-for': '203.0.113.60' };
		for (let i = 0; i < 10; i += 1) {
			expect(errorOf((await redeem(tokenBody(), ip)).text).code).toBe('INVALID_GRANT');
		}
		const limited = await redeem(tokenBody(), ip);

		expect(limited.status).toBe(429);
		expect(errorOf(limited.text).code).toBe('RATE_LIMITED');
		expect(Number(limited.headers['retry-after'])).toBeGreaterThan(0);
	});
});

describe('compatibilidad de /auth/login con el flujo activado y desactivado (T037)', () => {
	const login = () =>
		send(baseUrl, '/api/v1/auth/login', {
			method: 'POST',
			host: apiHost,
			headers: {
				'content-type': 'application/json',
				accept: 'application/json',
				'x-app-id': 'secretario',
				'x-app-version': '4.0.0'
			},
			body: JSON.stringify({ email: 'nadie@ejemplo.es', password: 'contraseña-mal-escrita' })
		});

	it('[BE-FR-99/CA3] responde lo mismo con el flujo activado que con el flujo desactivado', async () => {
		const enabled = await login();
		setOverrides('{}');
		try {
			const disabled = await login();
			expect(enabled.status).toBe(401);
			expect(disabled.status).toBe(enabled.status);
			expect(errorOf(disabled.text).code).toBe(errorOf(enabled.text).code);
			expect(errorOf(disabled.text).message).toBe(errorOf(enabled.text).message);
		} finally {
			setOverrides('{"browser_login_enabled":true}');
		}
	});
});
