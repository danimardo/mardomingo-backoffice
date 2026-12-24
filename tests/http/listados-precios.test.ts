// Contra el build: página de precios (BE-FR-113), rangos de estadísticas (BE-FR-114) y orden de las listas por GET
// (BE-FR-116). El orden es un parámetro de la URL, así que funciona sin JavaScript.
import { beforeAll, describe, expect, inject, it } from 'vitest';
import { loginAsAdmin, type AdminSession } from './admin-session';
import { send } from './client';

const baseUrl = inject('httpBaseUrl');
const databasePath = inject('httpDatabasePath');

let admin: AdminSession;

function get(path: string, cookie = admin.cookie) {
	return send(baseUrl, path, {
		host: admin.webHost,
		headers: { accept: 'text/html', cookie }
	});
}

beforeAll(async () => {
	admin = await loginAsAdmin(baseUrl, databasePath, {
		id: 'usr_http_listados_admin',
		email: 'admin.listados.http@ejemplo.es',
		password: 'contraseña-listados-http-123'
	});
});

describe('página de precios (BE-FR-113)', () => {
	it('muestra primero los paquetes, después el coste por operación y las preguntas, sin modelos', async () => {
		const result = await get('/precios', '');

		expect(result.status).toBe(200);
		const packs = result.text.indexOf('Paquetes de créditos');
		const operations = result.text.indexOf('Coste por operación');
		const faq = result.text.indexOf('Preguntas frecuentes');
		expect(packs).toBeGreaterThan(-1);
		expect(operations).toBeGreaterThan(packs);
		expect(faq).toBeGreaterThan(operations);
		expect(result.text).not.toMatch(/openrouter|mistral|voxtral|gemini/i);
	});
});

describe('rangos de las estadísticas (BE-FR-114)', () => {
	it('ofrece rangos rápidos que conservan los demás filtros, con selectores de fecha', async () => {
		const result = await get('/admin/estadisticas?agrupacion=app');

		expect(result.status).toBe(200);
		expect(result.text).toContain('Últimos 7 días');
		expect(result.text).toContain('type="date"');
		expect(result.text).toMatch(/href="[^"]*agrupacion=app&amp;desde=\d{4}-\d{2}-\d{2}/);
	});
});

describe('orden de las listas (BE-FR-116)', () => {
	it.each([
		'/admin/usuarios?columna=email&orden=asc',
		'/admin/auditoria?columna=accion&orden=asc',
		'/panel/movimientos?columna=creditos&orden=asc',
		'/panel/consumo?columna=estado&orden=desc',
		'/panel/facturas?columna=importe&orden=asc'
	])('%s responde 200', async (path) => {
		const result = await get(path);

		expect(result.status).toBe(200);
	});

	it('el encabezado activo anuncia el sentido y su enlace lo invierte', async () => {
		const result = await get('/admin/usuarios?columna=email&orden=asc');

		expect(result.text).toContain('aria-sort="ascending"');
		expect(result.text).toContain('columna=email&amp;orden=desc');
	});

	it('una columna desconocida vuelve al orden por defecto', async () => {
		const result = await get('/admin/usuarios?columna=inventada');

		expect(result.status).toBe(200);
		expect(result.text).toContain('aria-sort="descending"');
	});
});
