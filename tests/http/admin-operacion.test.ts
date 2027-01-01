// W41 · operación de IA contra el build con sesión de administrador (BE-FR-77, BE-FR-78; T311): sin confirmación nada cambia; activar
// sin un modelo compatible se rechaza con 400 y la operación sigue inactiva; una plantilla que no es JSON y unos ajustes fuera de rango
// responden 400 sin auditoría. La operación de prueba se deja como estaba sembrada (inactiva).
import Database from 'better-sqlite3';
import { beforeAll, describe, expect, inject, it } from 'vitest';
import { loginAsAdmin, postAdmin, type AdminSession } from './admin-session';
import { send } from './client';

const baseUrl = inject('httpBaseUrl');
const databasePath = inject('httpDatabasePath');
const SLUG = 'secretario';
const KEY = 'improve';
const PAGE = `/admin/apps/${SLUG}/operaciones/${KEY}`;

let session: AdminSession;

function auditCount(action: string): number {
	const db = new Database(databasePath, { readonly: true });
	try {
		const row = db
			.prepare<[string], { n: number }>('SELECT COUNT(*) AS n FROM admin_audit WHERE action = ?')
			.get(action);
		return row?.n ?? 0;
	} finally {
		db.close();
	}
}

function operationActive(): number {
	const db = new Database(databasePath, { readonly: true });
	try {
		const row = db
			.prepare<[string], { active: number }>('SELECT active FROM app_operations WHERE key = ?')
			.get(KEY);
		return row?.active ?? -1;
	} finally {
		db.close();
	}
}

beforeAll(async () => {
	session = await loginAsAdmin(baseUrl, databasePath, {
		id: 'usr_http_operacion_admin',
		email: 'admin.operacion.http@ejemplo.es',
		password: 'contraseña-operacion-http-123'
	});
});

describe('operación de IA con sesión de administrador (W41, T311)', () => {
	it('la ficha de la operación responde 200 con su clave', async () => {
		const result = await send(baseUrl, PAGE, {
			host: session.webHost,
			headers: { accept: 'text/html', cookie: session.cookie }
		});

		expect(result.status).toBe(200);
		expect(result.text).toContain(KEY);
	});

	it('activar sin confirmación no cambia la operación', async () => {
		const antes = auditCount('apps.operation.activate');
		const activaAntes = operationActive();

		const result = await postAdmin(session, `${PAGE}?/activar`, 'motivo=Sin+confirmar');

		expect(result.status).toBe(400);
		expect(operationActive()).toBe(activaAntes);
		expect(auditCount('apps.operation.activate')).toBe(antes);
	});

	it('activar sin un modelo compatible se rechaza y la operación sigue inactiva', async () => {
		const antes = auditCount('apps.operation.activate');
		const activaAntes = operationActive();

		const result = await postAdmin(
			session,
			`${PAGE}?/activar`,
			'motivo=Activar+sin+modelo&confirmado=true'
		);

		expect(result.status).toBe(400);
		expect(operationActive()).toBe(activaAntes);
		expect(auditCount('apps.operation.activate')).toBe(antes);
	});

	it('una plantilla que no es JSON responde 400 sin versionar nada', async () => {
		const antes = auditCount('apps.template.version');

		const result = await postAdmin(
			session,
			`${PAGE}?/guardarPlantilla`,
			'plantilla=no-es-json&motivo=Plantilla+de+prueba&confirmado=true'
		);

		expect(result.status).toBe(400);
		expect(auditCount('apps.template.version')).toBe(antes);
	});

	it('unos ajustes fuera de rango responden 400 y no se auditan', async () => {
		const antes = auditCount('apps.operation.settings');

		const result = await postAdmin(
			session,
			`${PAGE}?/guardarOperacion`,
			'tiempoMs=-1&tokensSalida=&temperaturaMilli=0&costeMaximoMicro=0&motivo=Fuera+de+rango&confirmado=true'
		);

		expect(result.status).toBe(400);
		expect(auditCount('apps.operation.settings')).toBe(antes);
	});

	// BE-FR-77: el recorrido completo del formulario contra el build. Se deja la columna como estaba (nula).
	it('guarda el razonamiento y el margen con motivo, los audita y permite quitarlos', async () => {
		const column = (name: 'reasoning_effort' | 'margin_override_ppm'): unknown => {
			const db = new Database(databasePath, { readonly: true });
			try {
				return db.prepare(`SELECT ${name} FROM app_operations WHERE key = ?`).pluck().get(KEY);
			} finally {
				db.close();
			}
		};
		const save = (action: string, field: string) =>
			postAdmin(session, `${PAGE}?/${action}`, `${field}&motivo=Prueba+HTTP&confirmado=true`);
		const antes = auditCount('apps.operation.reasoning');

		expect((await save('guardarRazonamiento', 'razonamiento=high')).status).toBe(303);
		expect(column('reasoning_effort')).toBe('high');
		expect((await save('guardarRazonamiento', 'razonamiento=auto')).status).toBe(400);
		expect(column('reasoning_effort')).toBe('high');
		expect((await save('guardarRazonamiento', 'razonamiento=')).status).toBe(303);
		expect(column('reasoning_effort')).toBeNull();
		expect(auditCount('apps.operation.reasoning')).toBe(antes + 2);

		const margin = column('margin_override_ppm');
		expect((await save('guardarMargen', 'margen=1%2C5')).status).toBe(303);
		expect(column('margin_override_ppm')).toBe(1_500_000);
		expect((await save('guardarMargen', 'margen=')).status).toBe(303);
		expect(column('margin_override_ppm')).toBeNull();
		expect(margin).toBeNull();
	});

	// BE-FR-77, BE-FR-61: cambiar el modelo desde la ficha. Se deja la columna como estaba.
	it('cambia el modelo si está en el catálogo, lo audita y rechaza uno desconocido conservando lo escrito', async () => {
		const MODEL = 'prueba/modelo-http';
		const write = (sql: string, ...values: unknown[]) => {
			const db = new Database(databasePath);
			try {
				return db.prepare(sql).run(...values);
			} finally {
				db.close();
			}
		};
		const model = (): unknown => {
			const db = new Database(databasePath, { readonly: true });
			try {
				return db.prepare('SELECT model FROM app_operations WHERE key = ?').pluck().get(KEY);
			} finally {
				db.close();
			}
		};
		const save = (value: string) =>
			postAdmin(
				session,
				`${PAGE}?/guardarModelo`,
				new URLSearchParams({
					modelo: value,
					motivo: 'Cambio de prueba',
					confirmado: 'true'
				}).toString()
			);
		const original = model();
		const antes = auditCount('apps.operation.model');

		const unknown = await save('prueba/no-existe');
		expect(unknown.status).toBe(400);
		expect(unknown.text).toContain('no está en el catálogo');
		expect(unknown.text).toContain('value="prueba/no-existe"');
		expect(unknown.text).toContain('value="Cambio de prueba"');
		expect(model()).toBe(original);
		expect(auditCount('apps.operation.model')).toBe(antes);

		try {
			write(
				`INSERT INTO model_cache (model_id, pricing, modalities, supported_parameters, fetched_at)
				 VALUES (?, ?, ?, ?, ?)`,
				MODEL,
				JSON.stringify({ inputPerMTokMicroUsd: 100_000, outputPerMTokMicroUsd: 400_000 }),
				JSON.stringify(['text', 'image']),
				JSON.stringify(['response_format', 'tools']),
				Date.now()
			);
			expect((await save(MODEL)).status).toBe(303);
			expect(model()).toBe(MODEL);
			expect(auditCount('apps.operation.model')).toBe(antes + 1);
		} finally {
			write('UPDATE app_operations SET model = ? WHERE key = ?', original, KEY);
			write('DELETE FROM model_cache WHERE model_id = ?', MODEL);
		}
	});

	it('una clave con formato inválido no casa con la ruta y responde 404 (param matcher, T310)', async () => {
		const result = await send(baseUrl, `/admin/apps/${SLUG}/operaciones/op_mal_formado`, {
			host: session.webHost,
			headers: { accept: 'text/html', cookie: session.cookie }
		});

		expect(result.status).toBe(404);
	});
});

// C-52 (T443; FR-094, BE-FR-55): guardar los parámetros y aplicarlos al grupo exigen motivo aunque los valores sean válidos. Con
// el motivo vacío responden 400 con el error en el campo y no auditan. Se envían los valores vigentes de la operación, así que,
// si la regla fallase, el cambio no alteraría a otras pruebas de la misma base.
describe('motivo obligatorio en W41 (C-52)', () => {
	function currentSettings(): string {
		const db = new Database(databasePath, { readonly: true });
		try {
			const row = db
				.prepare<
					[string],
					{
						timeout: number;
						tokens: number | null;
						temperature: number;
						cost: number;
					}
				>(
					`SELECT timeout_ms AS timeout, max_output_tokens AS tokens, temperature_milli AS temperature,
					 max_cost_micro AS cost FROM app_operations WHERE key = ?`
				)
				.get(KEY);
			if (row === undefined) throw new Error('falta la operación sembrada');
			return new URLSearchParams({
				tiempoMs: String(row.timeout),
				tokensSalida: row.tokens === null ? '' : String(row.tokens),
				temperaturaMilli: String(row.temperature),
				costeMaximoMicro: String(row.cost)
			}).toString();
		} finally {
			db.close();
		}
	}

	it.each(['guardarOperacion', 'aplicarAlGrupo'])(
		'%s con valores válidos y el motivo vacío responde 400 con el error en el campo y no audita',
		async (action) => {
			const antes = auditCount('apps.operation.settings');

			const result = await postAdmin(
				session,
				`${PAGE}?/${action}`,
				`${currentSettings()}&motivo=+++&confirmado=true`
			);

			expect(result.status).toBe(400);
			expect(result.text).toContain('Este campo es obligatorio.');
			expect(auditCount('apps.operation.settings')).toBe(antes);
		}
	);
});
