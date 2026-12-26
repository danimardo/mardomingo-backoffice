// Selector de idioma contra el build y sin JavaScript (spec 007, ID-FR-004, BE-FR-119): guarda la cookie y, con sesión, el
// idioma de la cuenta; vuelve a una dirección interna y, en una pública, con el prefijo que toque.
import Database from 'better-sqlite3';
import { hashPassword } from 'better-auth/crypto';
import { describe, expect, inject, it } from 'vitest';
import { send } from './client';

const baseUrl = inject('httpBaseUrl');
const port = new URL(baseUrl).port;
const host = `localhost:${port}`;
const origin = `http://localhost:${port}`;
const FORM = { 'content-type': 'application/x-www-form-urlencoded', accept: 'text/html', origin };

function choose(locale: string, redirectTo: string, cookie = '') {
	return send(baseUrl, '/preferencias?/idioma', {
		method: 'POST',
		host,
		headers: { ...FORM, ...(cookie === '' ? {} : { cookie }) },
		body: new URLSearchParams({ locale, redirectTo }).toString()
	});
}

const cookiesOf = (value: string | string[] | undefined): string => [value ?? []].flat().join('\n');

describe('selector de idioma', () => {
	it.each([
		['/precios', 'en', '/en/precios'],
		['/en/precios', 'es', '/precios'],
		['/login', 'en', '/login'],
		['https://ejemplo.invalid/x', 'en', '/en']
	])('desde %s en %s vuelve a %s y guarda la elección', async (from, locale, expected) => {
		const result = await choose(locale, from);

		expect(result.status).toBe(303);
		expect(result.headers['location']).toBe(expected);
		const cookie = cookiesOf(result.headers['set-cookie']);
		expect(cookie).toContain(`mm_locale=${locale}`);
		for (const attribute of ['HttpOnly', 'Secure', 'SameSite=Lax', 'Path=/', 'Max-Age=31536000'])
			expect(cookie).toContain(attribute);
	});

	it('la elección manda sobre el navegador', async () => {
		const result = await send(baseUrl, '/login', {
			host,
			headers: { accept: 'text/html', cookie: 'mm_locale=en' }
		});

		expect(result.text).toContain('<html lang="en"');
		expect(result.text).toContain('Changing the language clears the forms on this page.');
	});

	it('un idioma sin activar no se guarda', async () => {
		const result = await choose('ja', '/precios');

		expect(result.status).toBe(400);
		expect(result.headers['set-cookie']).toBeUndefined();
	});

	it('con sesión, también cambia el idioma de la cuenta', async () => {
		const email = 'idioma-selector@ejemplo.es';
		const password = 'contraseña-larga-123';
		const db = new Database(inject('httpDatabasePath'));
		try {
			const now = Date.now();
			db.prepare(
				`INSERT INTO user (id, name, email, email_verified, role, banned, email_normalized, created_at, updated_at)
				 VALUES ('usr_http_locale', '', ?, 1, 'user', 0, ?, ?, ?)`
			).run(email, email, now, now);
			db.prepare(
				`INSERT INTO account (id, user_id, account_id, provider_id, password, created_at, updated_at)
				 VALUES ('acc_http_locale', 'usr_http_locale', 'usr_http_locale', 'credential', ?, ?, ?)`
			).run(await hashPassword(password), now, now);

			const login = await send(baseUrl, '/login?/entrar', {
				method: 'POST',
				host,
				headers: { ...FORM, 'x-forwarded-for': '203.0.113.71' },
				body: new URLSearchParams({ email, password }).toString()
			});
			const session = [login.headers['set-cookie'] ?? []]
				.flat()
				.map((value) => value.split(';')[0])
				.join('; ');

			const result = await choose('en', '/panel', session);

			expect(result.headers['location']).toBe('/panel');
			const row: unknown = db.prepare("SELECT locale FROM user WHERE id = 'usr_http_locale'").get();
			expect(row).toEqual({ locale: 'en' });
		} finally {
			db.close();
		}
	});
});
