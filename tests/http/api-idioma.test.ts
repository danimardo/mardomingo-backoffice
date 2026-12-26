// Idioma de `error.message` en la API (spec 007, BE-FR-120; ID-FR-027): el que pida la app; sin indicación, el de la cuenta y,
// si no, español; un idioma no admitido, inglés. El código no cambia.
import Database from 'better-sqlite3';
import { describe, expect, inject, it } from 'vitest';
import { send, jsonOf } from './client';

const baseUrl = inject('httpBaseUrl');
const host = new URL(baseUrl).host;
const APP = { accept: 'application/json', 'x-app-id': 'secretario', 'x-app-version': '4.0.0' };

const ENGLISH = 'Your session is not valid. Please sign in again.';
const SPANISH = 'Tu sesión no es válida. Vuelve a iniciar sesión.';

describe('[BE-FR-120] idioma de los errores de la API', () => {
	it.each([
		['en-GB', ENGLISH],
		['ja', ENGLISH],
		['ru, es;q=0.5', SPANISH],
		['hi-IN', 'आपका सत्र मान्य नहीं है। कृपया फिर से साइन इन करें।'],
		['de-DE', 'Deine Sitzung ist ungültig. Melde dich erneut an.'],
		['pt-BR, es;q=0.5', 'A tua sessão não é válida. Inicia sessão novamente.'],
		['es-AR', SPANISH],
		['', SPANISH],
		['*', SPANISH]
	])('con Accept-Language «%s»', async (language, message) => {
		const result = await send(baseUrl, '/api/v1/me', {
			host,
			headers: { ...APP, 'accept-language': language }
		});

		expect(result.status).toBe(401);
		expect(jsonOf(result)).toMatchObject({ error: { code: 'UNAUTHENTICATED', message } });
	});

	it('sin indicación y con sesión, el de la cuenta; la cabecera manda', async () => {
		const token = 'token-de-la-cuenta-en-ingles-0123456789abcdef';
		const db = new Database(inject('httpDatabasePath'));
		try {
			const now = Date.now();
			db.prepare(
				`INSERT INTO user (id, name, email, email_verified, role, banned, email_normalized, locale, created_at, updated_at)
				 VALUES ('usr_http_apilocale', '', 'api-idioma@ejemplo.es', 1, 'user', 0, 'api-idioma@ejemplo.es', 'en', ?, ?)`
			).run(now, now);
			db.prepare(
				`INSERT INTO session (id, user_id, token, expires_at, app_id, device_name, app_version, created_at, updated_at)
				 SELECT 'ses_http_apilocale', 'usr_http_apilocale', ?, ?, id, 'Prueba HTTP', '4.0.0', ?, ? FROM apps WHERE slug = 'secretario'`
			).run(token, now + 86_400_000, now, now);
		} finally {
			db.close();
		}
		const accept = (language: string) =>
			send(baseUrl, '/api/v1/me/accept-terms', {
				method: 'POST',
				host,
				headers: {
					...APP,
					'accept-language': language,
					authorization: `Bearer ${token}`,
					'content-type': 'application/json'
				},
				body: '{}'
			});

		expect(jsonOf(await accept(''))).toMatchObject({
			error: { code: 'VALIDATION_ERROR', message: 'Check the data you sent.' }
		});
		expect(jsonOf(await accept('es'))).toMatchObject({
			error: { code: 'VALIDATION_ERROR', message: 'Revisa los datos enviados.' }
		});
	});
});
