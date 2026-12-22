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

function operationOf(key: string) {
	return {
		key,
		name: 'Descripción de un prompt',
		kind: 'chat',
		max_output_tokens: 80,
		timeout_ms: 30_000,
		capabilities: { image_input: false, structured_output: false, tools: false },
		proposal: { model: 'http/modelo-uno', max_cost_micro: 500_000 }
	};
}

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
		operations: [operationOf('describe_prompt')],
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

describe('[BE-FR-102/CA1] acceso (IM-FR-09)', () => {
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

describe('[BE-FR-102/CA1] comprobación de origen (IM-FR-18)', () => {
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

describe('[BE-FR-102/CA2] previsualizar y confirmar (IM-FR-10 a IM-FR-17)', () => {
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

describe('[BE-FR-103/CA1] exportar (spec 005, IM-FR-21 a IM-FR-24)', () => {
	it('descarga secretario como fichero JSON reimportable, sin caché', async () => {
		const result = await send(baseUrl, '/admin/apps/secretario/exportar', {
			host: admin.webHost,
			headers: { cookie: admin.cookie }
		});
		expect(result.status).toBe(200);
		expect(result.headers['content-type']).toContain('application/json');
		expect(result.headers['content-disposition']).toBe(
			'attachment; filename="secretario.app.json"'
		);
		expect(result.headers['cache-control']).toContain('no-store');
		const file: unknown = JSON.parse(result.text);
		expect(file).toMatchObject({ format_version: 1, app: { slug: 'secretario' } });
		expect(result.text).not.toContain('created_at');
	});

	it('lo exportado se vuelve a importar con otro slug', async () => {
		const exported = await send(baseUrl, '/admin/apps/secretario/exportar', {
			host: admin.webHost,
			headers: { cookie: admin.cookie }
		});
		const copy = exported.text.replace('"slug": "secretario"', '"slug": "http-copia"');
		expect(copy).not.toBe(exported.text);
		const { body, contentType } = multipart({ texto: copy });
		const preview = await postMultipart(admin, `${PAGE}?/previsualizar`, body, contentType);
		expect(preview.status).toBe(200);
		expect(preview.text).toContain('http-copia');
		expect(preview.text).toContain('Se añadirá');
	});

	it('una app inexistente responde 404 y una cuenta normal 403', async () => {
		const missing = await send(baseUrl, '/admin/apps/no-existe/exportar', {
			host: admin.webHost,
			headers: { cookie: admin.cookie }
		});
		expect(missing.status).toBe(404);
		const forbidden = await send(baseUrl, '/admin/apps/secretario/exportar', {
			host: user.webHost,
			headers: { cookie: user.cookie }
		});
		expect(forbidden.status).toBe(403);
		const anonymous = await send(baseUrl, '/admin/apps/secretario/exportar', {
			host: admin.webHost
		});
		expect(anonymous.status).toBe(303);
	});
});

describe('[BE-FR-101/CA2] guía y esquema (spec 005, IM-FR-07 e IM-FR-08)', () => {
	it('descarga la guía en Markdown y el JSON Schema, solo el administrador', async () => {
		const guide = await send(baseUrl, `${PAGE}/guia`, {
			host: admin.webHost,
			headers: { cookie: admin.cookie }
		});
		expect(guide.status).toBe(200);
		expect(guide.headers['content-type']).toContain('text/markdown');
		expect(guide.text).toContain('Guía del fichero de aplicación');

		const schema = await send(baseUrl, `${PAGE}/esquema`, {
			host: admin.webHost,
			headers: { cookie: admin.cookie }
		});
		expect(schema.status).toBe(200);
		expect(schema.headers['content-disposition']).toContain('app-file.schema.json');
		expect(JSON.parse(schema.text)).toMatchObject({ type: 'object' });

		for (const path of [`${PAGE}/guia`, `${PAGE}/esquema`]) {
			const forbidden = await send(baseUrl, path, {
				host: user.webHost,
				headers: { cookie: user.cookie }
			});
			expect(forbidden.status).toBe(403);
			const anonymous = await send(baseUrl, path, { host: admin.webHost });
			expect(anonymous.status).toBe(303);
		}
	});
});

describe('[BE-FR-102/CA5] ajustes de importación (T004b)', () => {
	it('se editan en Economía y el límite de operaciones se aplica a la siguiente importación', async () => {
		const page = await send(baseUrl, '/admin/economia', {
			host: admin.webHost,
			headers: { cookie: admin.cookie }
		});
		expect(page.status).toBe(200);
		for (const key of [
			'app_import_max_kb',
			'app_import_max_operations',
			'app_import_max_operation_cost_micro',
			'app_import_max_margin_ppm'
		]) {
			expect(page.text).toContain(key);
		}
		const save = (value: number, reason: string) =>
			postAdmin(
				admin,
				'/admin/economia?/guardarParametros',
				new URLSearchParams({
					clave: 'app_import_max_operations',
					valor: String(value),
					motivo: reason,
					confirmado: 'true'
				}).toString()
			);
		await save(1, 'Probar el límite de operaciones');
		try {
			const two = fileText('http-limite', {
				operations: [operationOf('describe_prompt'), operationOf('otra')]
			});
			const { body, contentType } = multipart({ texto: two });
			const result = await postMultipart(admin, `${PAGE}?/previsualizar`, body, contentType);
			expect(result.status).toBe(400);
			expect(appsNamed('http-limite')).toBe(0);
		} finally {
			await save(50, 'Restaurar el límite de operaciones');
		}
	});
});
