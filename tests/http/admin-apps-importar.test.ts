// W39b · importar una app por fichero contra el build (spec 005; IM-FR-05 a IM-FR-18, IM-FR-31): acceso solo del administrador,
// comprobación de origen, vista previa que no escribe, confirmación atómica y auditada, y rechazos sin escrituras.
import Database from 'better-sqlite3';
import { beforeAll, describe, expect, inject, it } from 'vitest';
import {
	FORM_HEADERS,
	loginAsAdmin,
	loginAsUser,
	postAdmin,
	type AdminSession
} from './admin-session';
import { send } from './client';

const baseUrl = inject('httpBaseUrl');
const databasePath = inject('httpDatabasePath');
const PAGE = '/admin/apps/importar';

let admin: AdminSession;
let user: AdminSession;

function scalar(sql: string, ...params: string[]): number {
	const db = new Database(databasePath, { readonly: true });
	try {
		const row = db.prepare<string[], { n: number }>(sql).get(...params);
		return row?.n ?? 0;
	} finally {
		db.close();
	}
}

const appCount = () => scalar('SELECT COUNT(*) AS n FROM apps');
const appsNamed = (slug: string) => scalar('SELECT COUNT(*) AS n FROM apps WHERE slug = ?', slug);

function fileText(slug: string, extra: Record<string, unknown> = {}): string {
	return JSON.stringify({
		format_version: 1,
		app: {
			slug,
			name: 'App importada por HTTP',
			client_types: ['desktop'],
			links: { landing: { type: 'internal' } }
		},
		sync_schema: { categories: { notes: { strategy: 'block' } } },
		operations: [
			{
				key: 'describe_prompt',
				name: 'Descripción de un prompt',
				kind: 'chat',
				max_output_tokens: 80,
				timeout_ms: 30_000,
				capabilities: { image_input: false, structured_output: false, tools: false },
				proposal: { model: 'http/modelo-uno', max_cost_micro: 500_000 }
			}
		],
		...extra
	});
}

/** Cuerpo `multipart/form-data` con un campo de texto y, opcionalmente, un fichero. */
function multipart(fields: Record<string, string>, file?: { name: string; content: string }) {
	const boundary = '----importacion-http-test';
	const parts: string[] = [];
	for (const [name, value] of Object.entries(fields)) {
		parts.push(
			`--${boundary}\r\nContent-Disposition: form-data; name="${name}"\r\n\r\n${value}\r\n`
		);
	}
	if (file !== undefined) {
		parts.push(
			`--${boundary}\r\nContent-Disposition: form-data; name="fichero"; filename="${file.name}"\r\nContent-Type: application/json\r\n\r\n${file.content}\r\n`
		);
	}
	parts.push(`--${boundary}--\r\n`);
	return {
		body: new TextEncoder().encode(parts.join('')),
		contentType: `multipart/form-data; boundary=${boundary}`
	};
}

function postMultipart(session: AdminSession, path: string, body: Uint8Array, contentType: string) {
	return send(session.baseUrl, path, {
		method: 'POST',
		host: session.webHost,
		headers: {
			'content-type': contentType,
			accept: 'text/html',
			origin: session.webOrigin,
			cookie: session.cookie
		},
		body
	});
}

beforeAll(async () => {
	const db = new Database(databasePath);
	try {
		for (const model of ['http/modelo-uno', 'http/modelo-dos']) {
			db.prepare(
				`INSERT OR IGNORE INTO model_cache (model_id, pricing, modalities, supported_parameters, fetched_at)
				 VALUES (?, '{"inputPerMTokMicroUsd":1,"outputPerMTokMicroUsd":2}', '["text"]', '[]', ?)`
			).run(model, Date.now());
		}
	} finally {
		db.close();
	}
	admin = await loginAsAdmin(baseUrl, databasePath, {
		id: 'usr_http_importar_admin',
		email: 'admin.importar.http@ejemplo.es',
		password: 'contraseña-importar-http-123'
	});
	user = await loginAsUser(baseUrl, databasePath, {
		id: 'usr_http_importar_user',
		email: 'user.importar.http@ejemplo.es',
		password: 'contraseña-importar-http-123'
	});
});

describe('acceso (IM-FR-01)', () => {
	it('un visitante anónimo es enviado al login', async () => {
		const result = await send(baseUrl, PAGE, { host: admin.webHost });
		expect(result.status).toBe(303);
		expect(result.headers.location).toContain('/login');
	});

	it('una cuenta normal recibe 403 al ver la página y al enviar el formulario', async () => {
		const page = await send(baseUrl, PAGE, {
			host: user.webHost,
			headers: { cookie: user.cookie }
		});
		expect(page.status).toBe(403);
		const { body, contentType } = multipart({ texto: fileText('http-usuario') });
		const post = await postMultipart(user, `${PAGE}?/previsualizar`, body, contentType);
		expect(post.status).toBe(403);
		expect(appsNamed('http-usuario')).toBe(0);
	});

	it('el administrador ve la página sin caché', async () => {
		const page = await send(baseUrl, PAGE, {
			host: admin.webHost,
			headers: { cookie: admin.cookie }
		});
		expect(page.status).toBe(200);
		expect(page.headers['cache-control']).toContain('no-store');
		expect(page.text).toContain('Importar una aplicación');
	});
});

describe('comprobación de origen (IM-FR-18)', () => {
	it('un POST con origen ajeno se rechaza y no escribe nada', async () => {
		const before = appCount();
		const { body, contentType } = multipart({ texto: fileText('http-origen') });
		const result = await send(baseUrl, `${PAGE}?/previsualizar`, {
			method: 'POST',
			host: admin.webHost,
			headers: {
				'content-type': contentType,
				accept: 'text/html',
				origin: 'https://sitio-ajeno.example',
				cookie: admin.cookie
			},
			body
		});
		expect(result.status).toBe(403);
		expect(appCount()).toBe(before);
	});
});

describe('previsualizar y confirmar (IM-FR-05 a IM-FR-16)', () => {
	it('la vista previa muestra lo que se añadiría y no escribe nada; subir fichero o pegar texto da lo mismo', async () => {
		const before = appCount();
		const text = fileText('http-vista');
		const pastedResult = multipart({ texto: text });
		const pasted = await postMultipart(
			admin,
			`${PAGE}?/previsualizar`,
			pastedResult.body,
			pastedResult.contentType
		);
		const uploadResult = multipart({}, { name: 'app.json', content: text });
		const uploaded = await postMultipart(
			admin,
			`${PAGE}?/previsualizar`,
			uploadResult.body,
			uploadResult.contentType
		);
		for (const result of [pasted, uploaded]) {
			expect(result.status).toBe(200);
			expect(result.text).toContain('Se añadirá');
			expect(result.text).toContain('http-vista');
		}
		expect(appCount()).toBe(before);
		expect(appsNamed('http-vista')).toBe(0);
	});

	it.each([
		['JSON roto', '{ no es json'],
		['campo desconocido', fileText('http-rechazo', { extra: 1 })],
		['versión 2', fileText('http-rechazo', { format_version: 2 })]
	])('rechaza %s con un 400, sin crear nada', async (_label, text) => {
		const before = appCount();
		const { body, contentType } = multipart({ texto: text });
		const result = await postMultipart(admin, `${PAGE}?/previsualizar`, body, contentType);
		expect(result.status).toBe(400);
		expect(result.text).toContain('No se ha podido leer el fichero');
		expect(appCount()).toBe(before);
	});

	it('confirma, crea la app con los valores del administrador, la audita y redirige a su ficha', async () => {
		const documento = JSON.stringify(JSON.parse(fileText('http-alta')));
		const result = await postAdmin(
			admin,
			`${PAGE}?/confirmar`,
			new URLSearchParams({
				documento,
				motivo: 'Alta de prueba por HTTP',
				'op.describe_prompt.activa': 'true',
				'op.describe_prompt.modelo': 'http/modelo-dos',
				'op.describe_prompt.tope': '900000'
			}).toString()
		);
		expect(result.status).toBe(303);
		expect(result.headers.location).toMatch(/^\/admin\/apps\/http-alta\?aviso=saved&auditoria=/);
		expect(appsNamed('http-alta')).toBe(1);
		expect(
			scalar(
				`SELECT COUNT(*) AS n FROM app_operations o JOIN apps a ON a.id = o.app_id
				 WHERE a.slug = 'http-alta' AND o.active = 1 AND o.model = 'http/modelo-dos' AND o.max_cost_micro = 900000`
			)
		).toBe(1);
		expect(
			scalar(
				"SELECT COUNT(*) AS n FROM admin_audit WHERE action = 'apps.import' AND reason = 'Alta de prueba por HTTP'"
			)
		).toBe(1);
	});

	it('una segunda confirmación informa de que no hay nada que añadir y no duplica', async () => {
		const documento = JSON.stringify(JSON.parse(fileText('http-alta')));
		const result = await postAdmin(
			admin,
			`${PAGE}?/confirmar`,
			new URLSearchParams({
				documento,
				motivo: 'Repetida',
				'op.describe_prompt.modelo': 'http/modelo-uno',
				'op.describe_prompt.tope': '500000'
			}).toString()
		);
		expect(result.status).toBe(400);
		expect(result.text).toContain('No hay nada que importar');
		expect(appsNamed('http-alta')).toBe(1);
	});

	it('un documento oculto manipulado se revalida: un tope absurdo no pasa', async () => {
		const result = await postAdmin(
			admin,
			`${PAGE}?/confirmar`,
			new URLSearchParams({
				documento: JSON.stringify(JSON.parse(fileText('http-manipulado'))),
				motivo: 'Intento',
				'op.describe_prompt.modelo': 'http/modelo-uno',
				'op.describe_prompt.tope': '999999999999'
			}).toString()
		);
		expect(result.status).toBe(400);
		expect(appsNamed('http-manipulado')).toBe(0);
	});

	it('sin motivo no importa nada', async () => {
		const result = await postAdmin(
			admin,
			`${PAGE}?/confirmar`,
			new URLSearchParams({
				documento: JSON.stringify(JSON.parse(fileText('http-sin-motivo'))),
				motivo: '',
				'op.describe_prompt.modelo': 'http/modelo-uno',
				'op.describe_prompt.tope': '500000'
			}).toString()
		);
		expect(result.status).toBe(400);
		expect(result.text).toContain('Escribe el motivo');
		expect(appsNamed('http-sin-motivo')).toBe(0);
	});
});

describe('enlaces', () => {
	it('/admin/apps enlaza con la importación', async () => {
		const result = await send(baseUrl, '/admin/apps', {
			host: admin.webHost,
			headers: { cookie: admin.cookie, ...{ accept: FORM_HEADERS.accept } }
		});
		expect(result.status).toBe(200);
		expect(result.text).toContain('/admin/apps/importar');
	});
});
