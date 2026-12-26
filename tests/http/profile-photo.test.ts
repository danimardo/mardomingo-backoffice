// Foto de perfil contra el build (spec 011, contracts/primeros-pasos-y-foto.md): subida por formulario, quién puede pedirla,
// sus cabeceras y la retirada por el administrador (BE-FR-130, BE-FR-131).
import Database from 'better-sqlite3';
import sharp from 'sharp';
import { beforeAll, describe, expect, inject, it } from 'vitest';
import { loginAsAdmin, loginAsUser, postAdmin, type AdminSession } from './admin-session';
import { send, type HttpResult } from './client';

const baseUrl = inject('httpBaseUrl');
const databasePath = inject('httpDatabasePath');

let owner: AdminSession;
let other: AdminSession;
let admin: AdminSession;
const OWNER_ID = 'usr_foto_duena';
const PHOTO = '/panel/perfil/foto';
const ADMIN_PHOTO = `/admin/usuarios/${OWNER_ID}/foto`;

const account = (id: string) => ({
	id,
	email: `${id}@ejemplo.es`,
	password: `contraseña-${id}-123`
});

beforeAll(async () => {
	owner = await loginAsUser(baseUrl, databasePath, account(OWNER_ID));
	other = await loginAsUser(baseUrl, databasePath, account('usr_foto_ajena'));
	admin = await loginAsAdmin(baseUrl, databasePath, account('usr_foto_admin'));
});

const get = (path: string, session: AdminSession | null, headers: Record<string, string> = {}) =>
	send(baseUrl, path, {
		host: owner.webHost,
		headers: { ...(session === null ? {} : { cookie: session.cookie }), ...headers }
	});

async function upload(
	session: AdminSession,
	bytes: Uint8Array<ArrayBuffer>,
	fields: Readonly<Record<string, string>> = {}
): Promise<HttpResult> {
	const form = new FormData();
	form.set('foto', new File([bytes], 'foto.jpg', { type: 'image/jpeg' }));
	for (const [key, value] of Object.entries(fields)) form.set(key, value);
	const encoded = new Response(form);
	return send(baseUrl, '/panel/perfil?/subirFoto', {
		method: 'POST',
		host: session.webHost,
		headers: {
			cookie: session.cookie,
			origin: session.webOrigin,
			accept: 'text/html',
			'content-type': encoded.headers.get('content-type') ?? ''
		},
		body: new Uint8Array(await encoded.arrayBuffer())
	});
}

const jpeg = async (): Promise<Uint8Array<ArrayBuffer>> =>
	new Uint8Array(
		await sharp({
			create: { width: 120, height: 80, channels: 3, background: { r: 1, g: 90, b: 60 } }
		})
			.jpeg()
			.toBuffer()
	);

describe('foto propia [BE-FR-130]', () => {
	it('sin foto es un 404', async () => {
		expect((await get(PHOTO, owner)).status).toBe(404);
	});

	it('se sube por formulario y se sirve como WebP privado con ETag y 304', async () => {
		const saved = await upload(owner, await jpeg());
		expect([saved.status, saved.headers.location]).toEqual([
			303,
			'/panel/perfil?aviso=photo_saved'
		]);

		const photo = await get(PHOTO, owner);

		expect(photo.status).toBe(200);
		expect(photo.headers['content-type']).toBe('image/webp');
		expect(photo.headers['x-content-type-options']).toBe('nosniff');
		expect(photo.headers['cache-control']).toBe('private, no-cache');
		const etag = photo.headers.etag;
		if (typeof etag !== 'string') throw new Error('falta el ETag');
		expect((await get(PHOTO, owner, { 'if-none-match': etag })).status).toBe(304);
	});

	it('[BE-FR-130/CA3] nadie más la obtiene: sin sesión manda al login y otra cuenta solo ve la suya', async () => {
		const anonymous = await get(PHOTO, null);
		expect([anonymous.status, anonymous.headers.location]).toEqual([303, '/login']);
		expect((await get(PHOTO, other)).status).toBe(404);
	});

	it('la de administración exige el rol', async () => {
		expect((await get(ADMIN_PHOTO, other)).status).toBe(403);
		expect((await get(ADMIN_PHOTO, owner)).status).toBe(403);
		expect((await get(ADMIN_PHOTO, null)).status).not.toBe(200);
		const seen = await get(ADMIN_PHOTO, admin);
		expect([seen.status, seen.headers['content-type']]).toEqual([200, 'image/webp']);
	});

	it('un fichero que no es imagen o un recorte a medias responden 400', async () => {
		expect((await upload(owner, new TextEncoder().encode('no soy una imagen'))).status).toBe(400);
		expect((await upload(owner, await jpeg(), { recorteX: '0' })).status).toBe(400);
		expect(
			(
				await upload(owner, await jpeg(), {
					recorteX: '900000',
					recorteY: '0',
					recorteLado: '900000'
				})
			).status
		).toBe(400);
		expect((await get(PHOTO, owner)).status).toBe(200);
	});
});

describe('retirada por el administrador [BE-FR-130/CA4]', () => {
	const remove = (body: string) =>
		postAdmin(admin, `/admin/usuarios/${OWNER_ID}?/quitarFoto`, body);
	const audits = (): number => {
		const db = new Database(databasePath, { readonly: true });
		try {
			return db
				.prepare<[string], { id: string }>(
					"SELECT id FROM admin_audit WHERE action = 'accounts.photo.remove' AND entity_id = ?"
				)
				.all(OWNER_ID).length;
		} finally {
			db.close();
		}
	};

	it('una cuenta sin el rol no puede quitarla', async () => {
		const result = await postAdmin(
			other,
			`/admin/usuarios/${OWNER_ID}?/quitarFoto`,
			'motivo=x&confirmado=true'
		);

		expect(result.status).toBe(403);
		expect((await get(PHOTO, owner)).status).toBe(200);
	});

	it('sin motivo o sin confirmar no cambia nada', async () => {
		expect((await remove('confirmado=true')).status).toBe(400);
		expect((await remove('motivo=inapropiada')).status).toBe(400);
		expect((await get(PHOTO, owner)).status).toBe(200);
		expect(audits()).toBe(0);
	});

	it('con motivo y confirmación la quita, audita y la persona lo ve en su perfil', async () => {
		const result = await remove('motivo=inapropiada&confirmado=true');

		expect(result.status).toBe(303);
		expect(result.headers.location).toMatch(
			new RegExp(`^/admin/usuarios/${OWNER_ID}\\?aviso=saved&auditoria=aud_`)
		);
		expect((await get(PHOTO, owner)).status).toBe(404);
		expect(audits()).toBe(1);
		const profile = await get('/panel/perfil', owner);
		expect(profile.text).toContain('El administrador ha retirado tu foto');
		expect(profile.text).not.toContain('inapropiada');
	});

	it('al subir otra, el aviso desaparece', async () => {
		await upload(owner, await jpeg());

		const profile = await get('/panel/perfil', owner);

		expect(profile.text).not.toContain('El administrador ha retirado tu foto');
	});

	it('quitarla la propia persona exige marcar la casilla', async () => {
		const post = (body: string) =>
			send(baseUrl, '/panel/perfil?/quitarFoto', {
				method: 'POST',
				host: owner.webHost,
				headers: {
					cookie: owner.cookie,
					origin: owner.webOrigin,
					accept: 'text/html',
					'content-type': 'application/x-www-form-urlencoded'
				},
				body
			});

		expect((await post('')).status).toBe(400);
		expect((await post('confirmado=true')).status).toBe(303);
		expect((await get(PHOTO, owner)).status).toBe(404);
	});
});
