// Selector de moneda contra el build y sin JavaScript (spec 007, BE-FR-122 CA3): guarda la cookie y vuelve a una dirección
// interna; con sesión, también en la cuenta; un valor fuera de la lista no se guarda.
import Database from 'better-sqlite3';
import { hashPassword } from 'better-auth/crypto';
import { describe, expect, inject, it } from 'vitest';
import { send } from './client';

const baseUrl = inject('httpBaseUrl');
const port = new URL(baseUrl).port;
const host = `localhost:${port}`;
const origin = `http://localhost:${port}`;
const FORM = { 'content-type': 'application/x-www-form-urlencoded', accept: 'text/html', origin };

function choose(currency: string, redirectTo: string, cookie = '') {
	return send(baseUrl, '/preferencias?/moneda', {
		method: 'POST',
		host,
		headers: { ...FORM, ...(cookie === '' ? {} : { cookie }) },
		body: new URLSearchParams({ currency, redirectTo }).toString()
	});
}

const cookiesOf = (value: string | string[] | undefined): string => [value ?? []].flat().join('\n');

describe('selector de moneda', () => {
	it.each(['USD', 'none'])('guarda «%s» en la cookie y vuelve a la página', async (currency) => {
		const result = await choose(currency, '/precios');

		expect(result.status).toBe(303);
		expect(result.headers['location']).toBe('/precios');
		const cookie = cookiesOf(result.headers['set-cookie']);
		expect(cookie).toContain(`mm_currency=${currency}`);
		for (const attribute of ['HttpOnly', 'Secure', 'SameSite=Lax', 'Path=/', 'Max-Age=31536000'])
			expect(cookie).toContain(attribute);
	});

	it('«según el navegador» borra la cookie', async () => {
		const result = await choose('auto', '/precios', 'mm_currency=USD');

		expect(result.status).toBe(303);
		expect(cookiesOf(result.headers['set-cookie'])).toMatch(/mm_currency=;.*Max-Age=0/);
	});

	it('no vuelve a una dirección externa', async () => {
		const result = await choose('USD', 'https://ejemplo.invalid/x');

		expect(result.headers['location']).toBe('/');
	});

	it('una moneda fuera de la lista no se guarda', async () => {
		const result = await choose('XXX', '/precios');

		expect(result.status).toBe(400);
		expect(result.headers['set-cookie']).toBeUndefined();
	});

	it('con sesión, también se guarda en la cuenta', async () => {
		const email = 'moneda-selector@ejemplo.es';
		const password = 'contraseña-larga-123';
		const db = new Database(inject('httpDatabasePath'));
		try {
			const now = Date.now();
			db.prepare(
				`INSERT INTO user (id, name, email, email_verified, role, banned, email_normalized, created_at, updated_at)
				 VALUES ('usr_http_currency', '', ?, 1, 'user', 0, ?, ?, ?)`
			).run(email, email, now, now);
			db.prepare(
				`INSERT INTO account (id, user_id, account_id, provider_id, password, created_at, updated_at)
				 VALUES ('acc_http_currency', 'usr_http_currency', 'usr_http_currency', 'credential', ?, ?, ?)`
			).run(await hashPassword(password), now, now);
			const login = await send(baseUrl, '/login?/entrar', {
				method: 'POST',
				host,
				headers: { ...FORM, 'x-forwarded-for': '203.0.113.72' },
				body: new URLSearchParams({ email, password }).toString()
			});
			const session = [login.headers['set-cookie'] ?? []]
				.flat()
				.map((value) => value.split(';')[0])
				.join('; ');
			const stored = (): unknown =>
				db.prepare("SELECT currency FROM user WHERE id = 'usr_http_currency'").get();

			await choose('GBP', '/panel', session);
			expect(stored()).toEqual({ currency: 'GBP' });

			await choose('auto', '/panel', session);
			expect(stored()).toEqual({ currency: null });
		} finally {
			db.close();
		}
	});
});
