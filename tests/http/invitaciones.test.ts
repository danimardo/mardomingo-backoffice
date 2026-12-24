// Invitaciones contra el build (spec 009; contracts/web-routes.md): solo un administrador invita, repetir el formulario no envía
// otro correo, la página de aceptación no filtra el enlace como `Referer` ni se indexa, y aceptar abre sesión una sola vez.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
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
const PASSWORD = 'contraseña-invitaciones-http-123';
const INVITED = `invitada.${String(Date.now())}@ejemplo.es`;

let admin: AdminSession;
let regular: AdminSession;
let token = '';

/** Correos del _outbox_ del entorno de pruebas dirigidos a esa dirección. */
function mailsTo(address: string): string[] {
	// La carpeta la crea el primer correo: en una máquina limpia puede no existir todavía.
	if (!existsSync('.outbox')) return [];
	return readdirSync('.outbox')
		.filter((name) => name.endsWith('.json'))
		.sort()
		.map((name): unknown => JSON.parse(readFileSync(join('.outbox', name), 'utf8')))
		.filter(
			(mail): mail is { to: string; text: string } =>
				typeof mail === 'object' && mail !== null && 'to' in mail && mail.to === address
		)
		.map((mail) => mail.text);
}

const get = (path: string, cookie = '') =>
	send(baseUrl, path, {
		host: admin.webHost,
		headers: { accept: 'text/html', ...(cookie === '' ? {} : { cookie }) }
	});

beforeAll(async () => {
	regular = await loginAsUser(baseUrl, databasePath, {
		id: 'usr_http_invita_normal',
		email: 'normal.invita.http@ejemplo.es',
		password: PASSWORD
	});
	admin = await loginAsAdmin(baseUrl, databasePath, {
		id: 'usr_http_invita_admin',
		email: 'admin.invita.http@ejemplo.es',
		password: PASSWORD
	});
});

afterAll(() => {
	token = '';
});

const fields = () =>
	new URLSearchParams({
		correo: INVITED,
		creditos: '25',
		caducidad: 'dias',
		dias: '30',
		mensaje: '',
		sinTope: '',
		motivo: 'alta de prueba'
	}).toString();

describe('invitar (administración)', () => {
	it('una cuenta sin rol de administrador no entra ni puede enviar', async () => {
		expect((await get('/admin/usuarios/invitar', regular.cookie)).status).toBe(403);
		const sent = await postAdmin(
			regular,
			'/admin/usuarios/invitar?/enviar',
			`${fields()}&confirmado=true&clave=clave-de-prueba-000001`
		);
		expect(sent.status).toBe(403);
		expect(mailsTo(INVITED)).toHaveLength(0);
	});

	it('revisar no envía; enviar dos veces el mismo formulario manda un solo correo', async () => {
		const preview = await postAdmin(admin, '/admin/usuarios/invitar?/revisar', fields());
		expect(preview.status).toBe(200);
		expect(mailsTo(INVITED)).toHaveLength(0);
		const key = /name="clave" value="([A-Za-z0-9-]+)"/.exec(preview.text)?.[1] ?? '';

		const body = `${fields()}&confirmado=true&clave=${key}`;
		const first = await postAdmin(admin, '/admin/usuarios/invitar?/enviar', body);
		const again = await postAdmin(admin, '/admin/usuarios/invitar?/enviar', body);

		expect(first.status).toBe(303);
		expect(String(first.headers.location)).toContain('/admin/usuarios/invitaciones/ivt_');
		expect(again.status).toBe(303);
		expect(mailsTo(INVITED)).toHaveLength(1);
		token = /token=([^\s&]+)/.exec(mailsTo(INVITED)[0] ?? '')?.[1] ?? '';
		expect(token).not.toBe('');
	});
});

describe('aceptar', () => {
	it('la página no se indexa, no se guarda en caché y no manda el enlace como Referer', async () => {
		const page = await get(`/invitacion?token=${token}`);

		expect(page.status).toBe(200);
		expect(page.headers['referrer-policy']).toBe('strict-origin');
		expect(page.headers['cache-control']).toBe('private, no-store');
		expect(page.headers['x-robots-tag']).toBe('noindex, nofollow');
		expect(page.text).toContain(INVITED);
	});

	it('abre sesión al aceptar y el enlace no sirve una segunda vez', async () => {
		const page = await get(`/invitacion?token=${token}`);
		const version = (name: string): string =>
			new RegExp(`name="${name}" value="([^"]*)"`).exec(page.text)?.[1] ?? '';
		const body = new URLSearchParams({
			password: PASSWORD,
			passwordConfirm: PASSWORD,
			acceptTerms: 'on',
			acceptPrivacy: 'on',
			acceptAup: 'on',
			ageDeclaration: 'on',
			versionTerms: version('versionTerms'),
			versionPrivacy: version('versionPrivacy'),
			versionAup: version('versionAup')
		}).toString();
		const post = () =>
			send(baseUrl, `/invitacion?/aceptar&token=${token}`, {
				method: 'POST',
				host: admin.webHost,
				headers: { ...FORM_HEADERS, origin: admin.webOrigin },
				body
			});

		const accepted = await post();
		expect(accepted.status).toBe(303);
		expect(accepted.headers.location).toBe('/panel');
		expect(String(accepted.headers['set-cookie'])).toContain('session');

		expect((await post()).status).toBe(400);
		expect((await get(`/invitacion?token=${token}`)).text).not.toContain('name="password"');
	});
});

describe('seguir y anular', () => {
	it('la lista y la ficha son solo de administración, y anular exige motivo', async () => {
		expect((await get('/admin/usuarios/invitaciones', regular.cookie)).status).toBe(403);
		const other = `otra.${String(Date.now())}@ejemplo.es`;
		const preview = await postAdmin(
			admin,
			'/admin/usuarios/invitar?/revisar',
			fields().replace(encodeURIComponent(INVITED), encodeURIComponent(other))
		);
		const key = /name="clave" value="([A-Za-z0-9-]+)"/.exec(preview.text)?.[1] ?? '';
		const sent = await postAdmin(
			admin,
			'/admin/usuarios/invitar?/enviar',
			`${fields().replace(encodeURIComponent(INVITED), encodeURIComponent(other))}&confirmado=true&clave=${key}`
		);
		const detail = String(sent.headers.location).split('?')[0] ?? '';

		const list = await get('/admin/usuarios/invitaciones?orden=correo&dir=asc', admin.cookie);
		expect(list.status).toBe(200);
		expect(list.text).toContain(other);
		expect((await postAdmin(regular, `${detail}?/anular`, 'motivo=x')).status).toBe(403);
		expect((await postAdmin(admin, `${detail}?/anular`, 'motivo=')).status).toBe(400);
		expect((await postAdmin(admin, `${detail}?/reenviar`, '')).status).toBe(429);
		const revoked = await postAdmin(admin, `${detail}?/anular`, 'motivo=error');
		expect(revoked.status).toBe(303);
		expect(String(revoked.headers.location)).toContain('auditoria=');
	});
});

describe('respuestas públicas neutras (IN-FR-027)', () => {
	it('todo enlace que no sirve enseña el mismo aviso, sin datos ni formulario', async () => {
		for (const bad of [token, 'a'.repeat(43), '']) {
			const page = await get(`/invitacion?token=${bad}`);

			expect(page.status).toBe(200);
			expect(page.text).toContain('Este enlace no sirve');
			expect(page.text).not.toContain(INVITED);
			expect(page.text).not.toContain('name="password"');
		}
	});

	it('un envío con contraseñas distintas no las devuelve', async () => {
		const result = await send(baseUrl, `/invitacion?/aceptar&token=${'a'.repeat(43)}`, {
			method: 'POST',
			host: admin.webHost,
			headers: { ...FORM_HEADERS, origin: admin.webOrigin },
			body: 'password=secreta-uno-123&passwordConfirm=secreta-dos-123'
		});

		expect(result.status).toBe(400);
		expect(result.text).not.toContain('secreta-uno-123');
	});
});
