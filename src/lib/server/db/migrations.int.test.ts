// Migraciones de drizzle sobre una BD vacía (T082; Historias 15.14): crean las tablas de todas las funcionalidades y
// los triggers de inmutabilidad, y aplicarlas de nuevo no cambia nada. Las migraciones de datos se prueban sobre una base
// desplegada en la versión anterior (journal recortado), con filas sembradas antes de aplicar las restantes.
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { openDatabase, type OpenedDatabase } from './client';
import { applyMigrations } from './migrate';

let dir: string;
let opened: OpenedDatabase | undefined;

beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), 'mdm-migrations-'));
});

afterEach(() => {
	opened?.sqlite.close();
	opened = undefined;
	rmSync(dir, { recursive: true, force: true });
});

function namesOf(open: OpenedDatabase, type: 'table' | 'trigger'): string[] {
	return open.sqlite
		.prepare<[string], { name: string }>(
			"select name from sqlite_master where type = ? and name not like 'sqlite_%' and name not like '__drizzle%' order by name"
		)
		.all(type)
		.map((row) => row.name);
}

describe('migraciones sobre una BD vacía', () => {
	it('crean las 43 tablas de las funcionalidades, los 10 triggers de inmutabilidad y los 2 de cuenta borrada', () => {
		opened = openDatabase(join(dir, 'app.db'));
		migrate(opened.db, { migrationsFolder: 'drizzle' });

		expect(namesOf(opened, 'table')).toHaveLength(43);
		expect(namesOf(opened, 'trigger')).toEqual([
			'admin_audit_no_delete',
			'admin_audit_no_update',
			'credit_movements_no_delete',
			'credit_movements_no_update',
			'invoices_no_delete',
			'invoices_no_update',
			'legal_translations_no_delete',
			'legal_translations_no_update',
			'prompt_templates_no_delete',
			'prompt_templates_no_update',
			'sync_documents_deleted_user_no_insert',
			'sync_documents_deleted_user_no_update'
		]);
	});

	it('aplicarlas de nuevo no cambia el esquema ni falla', () => {
		const open = openDatabase(join(dir, 'app.db'));
		opened = open;
		migrate(open.db, { migrationsFolder: 'drizzle' });
		const before = namesOf(open, 'table');

		expect(() => {
			migrate(open.db, { migrationsFolder: 'drizzle' });
		}).not.toThrow();
		expect(namesOf(open, 'table')).toEqual(before);
	});
});

const journalSchema = z.object({
	entries: z.array(z.looseObject({ tag: z.string() }))
});

/** Copia de `drizzle/` con el journal recortado hasta `lastTag` (incluida): simula una base desplegada en esa versión. */
function migrationsUpTo(lastTag: string): string {
	const folder = join(dir, 'drizzle-hasta');
	mkdirSync(join(folder, 'meta'), { recursive: true });
	const journal = journalSchema.parse(
		JSON.parse(readFileSync(join('drizzle', 'meta', '_journal.json'), 'utf8'))
	);
	const last = journal.entries.findIndex((entry) => entry.tag === lastTag);
	expect(last).toBeGreaterThanOrEqual(0);
	const entries = journal.entries.slice(0, last + 1);
	for (const entry of entries) {
		copyFileSync(join('drizzle', `${entry.tag}.sql`), join(folder, `${entry.tag}.sql`));
	}
	writeFileSync(join(folder, 'meta', '_journal.json'), JSON.stringify({ ...journal, entries }));
	return folder;
}

/** Inserta una app con el `sync_schema` dado, con las columnas de la versión 0016. */
function insertApp(open: OpenedDatabase, slug: string, syncSchema: unknown): void {
	open.sqlite
		.prepare(
			`INSERT INTO apps (id, slug, name, client_types, links, sync_schema, created_at, updated_at)
			 VALUES (?, ?, ?, '["desktop"]', '{"landing":{"type":"internal"}}', ?, 1000, 1000)`
		)
		.run(`app_${slug}`, slug, slug, JSON.stringify(syncSchema));
}

function appRow(open: OpenedDatabase, slug: string): { syncSchema: unknown; updatedAt: number } {
	const row = z
		.object({ sync_schema: z.string(), updated_at: z.number() })
		.parse(
			open.sqlite.prepare('SELECT sync_schema, updated_at FROM apps WHERE slug = ?').get(slug)
		);
	return { syncSchema: JSON.parse(row.sync_schema), updatedAt: row.updated_at };
}

// Esquema de `secretario` sembrado antes de D14 (sin `personal`).
const OLD_SECRETARIO_SCHEMA = {
	categories: {
		coreReplacements: { strategy: 'block' },
		prompts: { strategy: 'block' },
		preferences: { strategy: 'keyed', keys: ['language'] }
	}
};

describe('T397 (C-05): `prompts` de `secretario` pasa a ser personal en las bases ya sembradas', () => {
	const PERSONAL_PROMPTS_MIGRATION = join('drizzle', '0017_secretario_prompts_personal.sql');

	it('marca `personal: true` en la fila sembrada con el esquema anterior y actualiza `updated_at`', () => {
		const open = openDatabase(join(dir, 'app.db'));
		opened = open;
		migrate(open.db, { migrationsFolder: migrationsUpTo('0016_refund_keys_reembolso') });
		insertApp(open, 'secretario', OLD_SECRETARIO_SCHEMA);

		migrate(open.db, { migrationsFolder: 'drizzle' });

		const row = appRow(open, 'secretario');
		expect(row.syncSchema).toEqual({
			categories: {
				...OLD_SECRETARIO_SCHEMA.categories,
				prompts: { strategy: 'block', personal: true }
			}
		});
		// Cambiar `updated_at` invalida la caché de `sync` (`syncSchemaStampOf`).
		expect(row.updatedAt).toBeGreaterThan(1000);
	});

	it('no pisa un `prompts` que el administrador cambió, ni toca otras apps', () => {
		const open = openDatabase(join(dir, 'app.db'));
		opened = open;
		migrate(open.db, { migrationsFolder: migrationsUpTo('0016_refund_keys_reembolso') });
		const changedByAdmin = {
			categories: { prompts: { strategy: 'items', key: 'id', tombstone_ttl_days: 30 } }
		};
		insertApp(open, 'secretario', changedByAdmin);
		insertApp(open, 'otra', OLD_SECRETARIO_SCHEMA);

		migrate(open.db, { migrationsFolder: 'drizzle' });

		expect(appRow(open, 'secretario')).toEqual({ syncSchema: changedByAdmin, updatedAt: 1000 });
		expect(appRow(open, 'otra')).toEqual({ syncSchema: OLD_SECRETARIO_SCHEMA, updatedAt: 1000 });
	});

	it('es idempotente: repetir la sentencia no vuelve a tocar la fila', () => {
		const open = openDatabase(join(dir, 'app.db'));
		opened = open;
		migrate(open.db, { migrationsFolder: migrationsUpTo('0016_refund_keys_reembolso') });
		insertApp(open, 'secretario', OLD_SECRETARIO_SCHEMA);
		migrate(open.db, { migrationsFolder: 'drizzle' });
		open.sqlite.prepare('UPDATE apps SET updated_at = 2000 WHERE slug = ?').run('secretario');
		const migrated = appRow(open, 'secretario');

		open.sqlite.exec(readFileSync(PERSONAL_PROMPTS_MIGRATION, 'utf8'));
		migrate(open.db, { migrationsFolder: 'drizzle' });

		expect(appRow(open, 'secretario')).toEqual(migrated);
	});
});

describe('T405 (C-13): `refund_keys` guarda importe y total del reembolso', () => {
	/** Compra y clave de reembolso aplicada con las columnas de la versión 0017 (las FK de la compra no importan aquí). */
	function insertLegacyRefundKey(open: OpenedDatabase): void {
		open.sqlite.pragma('foreign_keys = OFF');
		open.sqlite.exec(
			`INSERT INTO payments (id, user_id, pack_id, attempt_id, provider, provider_ref, status, amount_eur_cents,
				base_eur_cents, vat_eur_cents, vat_rate_ppm, country, credits_micro, simulated, withdrawal_acceptance_id,
				refunded_eur_cents, completed_at)
			 VALUES ('pay_1', 'usr_1', 'pck_1', 'att_1', 'stripe', 'ref_1', 'partially_refunded', 1000, 826, 174, 210000, 'ES',
				10500000000, 0, 'tac_1', 400, 1000);
			 INSERT INTO refund_keys (key, payment_id, status, created_at) VALUES ('k_antigua', 'pay_1', 'applied', 2000);`
		);
		open.sqlite.pragma('foreign_keys = ON');
	}

	function refundKeyRows(open: OpenedDatabase): unknown[] {
		return open.sqlite
			.prepare(
				'SELECT key, payment_id, status, amount_eur_cents, refunded_after_eur_cents, created_at FROM refund_keys ORDER BY key'
			)
			.all();
	}

	it('conserva las claves existentes con importe y total nulos, y su índice', () => {
		const open = openDatabase(join(dir, 'app.db'));
		opened = open;
		migrate(open.db, { migrationsFolder: migrationsUpTo('0017_secretario_prompts_personal') });
		insertLegacyRefundKey(open);

		migrate(open.db, { migrationsFolder: 'drizzle' });

		expect(refundKeyRows(open)).toEqual([
			{
				key: 'k_antigua',
				payment_id: 'pay_1',
				status: 'applied',
				amount_eur_cents: null,
				refunded_after_eur_cents: null,
				created_at: 2000
			}
		]);
		expect(
			open.sqlite
				.prepare("SELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name = 'refund_keys'")
				.all()
		).toContainEqual({ name: 'refund_keys_payment_idx' });
		expect(open.sqlite.pragma('foreign_key_check(refund_keys)')).toEqual([]);
	});

	it('admite importe y total juntos y rechaza uno sin el otro, negativos o un total menor que el importe', () => {
		const open = openDatabase(join(dir, 'app.db'));
		opened = open;
		migrate(open.db, { migrationsFolder: migrationsUpTo('0017_secretario_prompts_personal') });
		insertLegacyRefundKey(open);
		migrate(open.db, { migrationsFolder: 'drizzle' });
		const insert = open.sqlite.prepare(
			"INSERT INTO refund_keys (key, payment_id, status, amount_eur_cents, refunded_after_eur_cents) VALUES (?, 'pay_1', 'applied', ?, ?)"
		);

		expect(() => insert.run('k_nueva', 300, 700)).not.toThrow();
		expect(() => insert.run('k_solo_importe', 300, null)).toThrow(/CHECK/);
		expect(() => insert.run('k_solo_total', null, 700)).toThrow(/CHECK/);
		expect(() => insert.run('k_negativa', -1, 700)).toThrow(/CHECK/);
		expect(() => insert.run('k_total_menor', 300, 200)).toThrow(/CHECK/);
	});
});

describe('T435 (C-43): `sync_documents` rechaza las filas de una cuenta borrada', () => {
	/** Cuenta viva (`deleted_at` nulo) o borrada y anonimizada (`deleted_at` con fecha), con las columnas obligatorias de `user`. */
	function insertUser(open: OpenedDatabase, id: string, deletedAt: number | null): void {
		open.sqlite
			.prepare(
				`INSERT INTO user (id, name, email, email_verified, role, banned, email_normalized, deleted_at, created_at, updated_at)
				 VALUES (?, '', ?, 1, 'user', 0, ?, ?, 1000, 1000)`
			)
			.run(
				id,
				deletedAt === null ? `${id}@ejemplo.es` : `deleted+${id}@invalid`,
				deletedAt === null ? `${id}@ejemplo.es` : null,
				deletedAt
			);
	}

	function migratedWithAccounts(): OpenedDatabase {
		const open = openDatabase(join(dir, 'app.db'));
		opened = open;
		migrate(open.db, { migrationsFolder: 'drizzle' });
		insertApp(open, 'notas', { categories: { notas: { strategy: 'block' } } });
		insertUser(open, 'usr_viva', null);
		insertUser(open, 'usr_borrada', 5000);
		return open;
	}

	const INSERT_DOCUMENT =
		"INSERT INTO sync_documents (user_id, app_id, revision, data, created_at, updated_at) VALUES (?, 'app_notas', 1, '{}', 1000, 1000)";

	it('una cuenta viva inserta, actualiza y borra su documento', () => {
		const open = migratedWithAccounts();

		expect(() => open.sqlite.prepare(INSERT_DOCUMENT).run('usr_viva')).not.toThrow();
		expect(() =>
			open.sqlite
				.prepare('UPDATE sync_documents SET revision = 2, data = \'{"a":1}\' WHERE user_id = ?')
				.run('usr_viva')
		).not.toThrow();
		expect(
			open.sqlite.prepare('DELETE FROM sync_documents WHERE user_id = ?').run('usr_viva').changes
		).toBe(1);
	});

	it('una cuenta borrada no puede insertar un documento: aborta con el mensaje que traduce `sync`', () => {
		const open = migratedWithAccounts();

		expect(() => open.sqlite.prepare(INSERT_DOCUMENT).run('usr_borrada')).toThrow(
			/^sync_documents_user_deleted$/
		);
		expect(open.sqlite.prepare('SELECT count(*) AS n FROM sync_documents').get()).toEqual({ n: 0 });
	});

	it('el documento de una cuenta que se borra después ya no se actualiza, pero sí se borra', () => {
		const open = migratedWithAccounts();
		open.sqlite.prepare(INSERT_DOCUMENT).run('usr_viva');
		open.sqlite
			.prepare('UPDATE user SET deleted_at = 6000, email_normalized = NULL WHERE id = ?')
			.run('usr_viva');

		expect(() =>
			open.sqlite
				.prepare('UPDATE sync_documents SET revision = revision + 1 WHERE user_id = ?')
				.run('usr_viva')
		).toThrow(/^sync_documents_user_deleted$/);
		expect(
			open.sqlite.prepare('DELETE FROM sync_documents WHERE user_id = ?').run('usr_viva').changes
		).toBe(1);
	});

	it('pasar un documento a una cuenta borrada también se rechaza', () => {
		const open = migratedWithAccounts();
		open.sqlite.prepare(INSERT_DOCUMENT).run('usr_viva');

		expect(() =>
			open.sqlite
				.prepare("UPDATE sync_documents SET user_id = 'usr_borrada' WHERE user_id = 'usr_viva'")
				.run()
		).toThrow(/^sync_documents_user_deleted$/);
	});
});

describe('T447 (C-56): la migración 0020 borra `settings.fx_usd_eur`, que ya no lee nadie', () => {
	function settingKeys(open: OpenedDatabase): string[] {
		return open.sqlite
			.prepare<[], { key: string }>('SELECT key FROM settings ORDER BY key')
			.all()
			.map((row) => row.key);
	}

	it('borra la fila sembrada y deja intactos los demás parámetros', () => {
		const open = openDatabase(join(dir, 'app.db'));
		opened = open;
		migrate(open.db, { migrationsFolder: migrationsUpTo('0019_sync_documents_cuenta_borrada') });
		open.sqlite.exec(
			`INSERT INTO settings (key, value, updated_at) VALUES ('fx_usd_eur', '920000', 1000);
			 INSERT INTO settings (key, value, updated_at) VALUES ('max_debt', '200000000', 1000);`
		);

		migrate(open.db, { migrationsFolder: 'drizzle' });

		expect(settingKeys(open)).toEqual(['max_debt']);
		expect(
			open.sqlite
				.prepare<[], { value: string }>("SELECT value FROM settings WHERE key = 'max_debt'")
				.get()
		).toEqual({ value: '200000000' });
	});

	it('sin la fila (base nueva o ya borrada) no falla ni cambia nada', () => {
		const open = openDatabase(join(dir, 'app.db'));
		opened = open;
		migrate(open.db, { migrationsFolder: migrationsUpTo('0019_sync_documents_cuenta_borrada') });
		open.sqlite.exec(
			"INSERT INTO settings (key, value, updated_at) VALUES ('max_debt', '200000000', 1000);"
		);

		expect(() => {
			migrate(open.db, { migrationsFolder: 'drizzle' });
		}).not.toThrow();
		expect(settingKeys(open)).toEqual(['max_debt']);
	});
});

describe('T038 (spec 002, fase 3): la migración 0021 admite la voz sin perder operaciones ni catálogo', () => {
	function seedBefore(open: OpenedDatabase): void {
		insertApp(open, 'lexvox', { categories: {} });
		open.sqlite.exec(`
			INSERT INTO user (id, email, name, created_at, updated_at) VALUES ('u1', 'a@b.es', 'A', 1000, 1000);
			INSERT INTO app_operations (id, app_id, key, name, kind, model, max_cost_micro, timeout_ms, capabilities, active, created_at, updated_at)
			VALUES ('aop1', 'app_lexvox', 'translate_eco', 'Traducir', 'chat', 'm/modelo', 1000, 180000,
			        '{"image_input":false,"structured_output":false,"tools":false}', 1, 1000, 1000);
			INSERT INTO ai_operations (id, user_id, app_id, app_operation_id, status, provider, model, charged_micro, hold_micro, created_at, completed_at)
			VALUES ('op1', 'u1', 'app_lexvox', 'aop1', 'ok', 'openrouter', 'm/modelo', 250, NULL, 2000, 2100);
		`);
	}

	it('conserva las filas con las claves foráneas activas, deja nulas las columnas nuevas y no deja claves rotas', () => {
		const open = openDatabase(join(dir, 'app.db'));
		opened = open;
		migrate(open.db, { migrationsFolder: migrationsUpTo('0020_settings_sin_fx_usd_eur') });
		seedBefore(open);

		applyMigrations(open.sqlite, open.db, 'drizzle');

		expect(open.sqlite.pragma('foreign_keys', { simple: true })).toBe(1);
		expect(open.sqlite.pragma('foreign_key_check')).toEqual([]);
		expect(
			z
				.object({ speech_config: z.null(), kind: z.literal('chat'), model: z.string() })
				.parse(
					open.sqlite
						.prepare("SELECT speech_config, kind, model FROM app_operations WHERE id = 'aop1'")
						.get()
				)
		).toMatchObject({ model: 'm/modelo' });
		expect(
			z
				.object({
					characters: z.null(),
					charged_micro: z.literal(250),
					provider: z.literal('openrouter')
				})
				.parse(
					open.sqlite
						.prepare(
							"SELECT characters, charged_micro, provider FROM ai_operations WHERE id = 'op1'"
						)
						.get()
				)
		).toMatchObject({ charged_micro: 250 });
	});

	it('admite operaciones de voz con su configuración y proveedores gemini y openai, y rechaza combinaciones incoherentes', () => {
		const open = openDatabase(join(dir, 'app.db'));
		opened = open;
		migrate(open.db, { migrationsFolder: migrationsUpTo('0020_settings_sin_fx_usd_eur') });
		seedBefore(open);
		applyMigrations(open.sqlite, open.db, 'drizzle');

		const insertOperation = (id: string, kind: string, speechConfig: string | null): void => {
			open.sqlite
				.prepare(
					`INSERT INTO app_operations (id, app_id, key, name, kind, model, max_cost_micro, timeout_ms, capabilities, speech_config, active, created_at, updated_at)
					 VALUES (?, 'app_lexvox', ?, 'Voz', ?, 'gemini/modelo', 1000, 120000,
					         '{"image_input":false,"structured_output":false,"tools":false}', ?, 0, 1000, 1000)`
				)
				.run(id, `k_${id}`, kind, speechConfig);
		};
		const config = JSON.stringify({
			provider: 'gemini',
			maxSpeakers: 2,
			maxTurnsPerRequest: 12,
			maxCharsPerRequest: 2500,
			supportsSpeed: false,
			sampleRate: 24000,
			languages: ['es']
		});
		expect(() => {
			insertOperation('v1', 'speech', config);
		}).not.toThrow();
		expect(() => {
			insertOperation('v2', 'speech', null);
		}).toThrow(/speech_config_matches_kind/);
		expect(() => {
			insertOperation('v3', 'chat', config);
		}).toThrow(/speech_config_matches_kind/);

		const insertAi = (id: string, provider: string): void => {
			open.sqlite
				.prepare(
					`INSERT INTO ai_operations (id, user_id, app_id, app_operation_id, status, provider, characters, created_at, completed_at)
					 VALUES (?, 'u1', 'app_lexvox', 'v1', 'ok', ?, 120, 3000, 3100)`
				)
				.run(id, provider);
		};
		expect(() => {
			insertAi('a1', 'gemini');
			insertAi('a2', 'openai');
		}).not.toThrow();
		expect(() => {
			insertAi('a3', 'otro');
		}).toThrow(/provider_enum/);
	});
});

describe('T008 (spec 003): la migración 0022 añade las autorizaciones y amplía los límites de autenticación', () => {
	function seedBefore(open: OpenedDatabase): void {
		insertApp(open, 'secretario', {});
		open.sqlite.exec(`
			INSERT INTO auth_rate_limits (scope, ip, count, window_start) VALUES ('login', '203.0.113.7', 3, 5000);
			INSERT INTO auth_rate_limits (scope, ip, count, window_start) VALUES ('signup', '203.0.113.8', 1, 6000);
		`);
	}

	it('conserva los contadores existentes y admite los dos ámbitos nuevos, sin claves rotas', () => {
		const open = openDatabase(join(dir, 'app.db'));
		opened = open;
		migrate(open.db, { migrationsFolder: migrationsUpTo('0021_voz_speech') });
		seedBefore(open);

		applyMigrations(open.sqlite, open.db, 'drizzle');

		expect(open.sqlite.pragma('foreign_key_check')).toEqual([]);
		expect(
			open.sqlite.prepare('SELECT scope, ip, count FROM auth_rate_limits ORDER BY scope').all()
		).toEqual([
			{ scope: 'login', ip: '203.0.113.7', count: 3 },
			{ scope: 'signup', ip: '203.0.113.8', count: 1 }
		]);
		const insert = (scope: string): void => {
			open.sqlite
				.prepare(
					"INSERT INTO auth_rate_limits (scope, ip, count, window_start) VALUES (?, 'x', 1, 1)"
				)
				.run(scope);
		};
		expect(() => {
			insert('oauth_authorize');
			insert('oauth_token');
		}).not.toThrow();
		expect(() => {
			insert('otro');
		}).toThrow(/scope_enum/);
		// El índice de ventana sigue existiendo tras recrear la tabla.
		expect(
			open.sqlite
				.prepare("SELECT name FROM sqlite_master WHERE name = 'auth_rate_limits_window_idx'")
				.all()
		).toHaveLength(1);
	});

	it('la tabla de autorizaciones valida estados e intenciones y exige resumen único', () => {
		const open = openDatabase(join(dir, 'app.db'));
		opened = open;
		applyMigrations(open.sqlite, open.db, 'drizzle');
		insertApp(open, 'secretario', {});
		const insert = (id: string, hash: string, status: string, intent = 'login'): void => {
			open.sqlite
				.prepare(
					`INSERT INTO oauth_authorizations (id, request_hash, app_id, redirect_uri, state, code_challenge, intent, status, expires_at, created_at)
					 VALUES (?, ?, 'app_secretario', 'http://127.0.0.1:49731/callback', 'estado-de-prueba', ?, ?, ?, 2000, 1000)`
				)
				.run(id, hash, 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM', intent, status);
		};
		expect(() => {
			insert('o1', 'h1', 'pending');
		}).not.toThrow();
		expect(() => {
			insert('o2', 'h1', 'pending');
		}).toThrow(/UNIQUE/);
		expect(() => {
			insert('o3', 'h3', 'otro');
		}).toThrow(/status_enum/);
		expect(() => {
			insert('o4', 'h4', 'pending', 'otra');
		}).toThrow(/intent_enum/);
	});
});

describe('spec 008: la migración 0023 añade lo absorbido por el límite de la petición', () => {
	it('solo añade: las operaciones existentes quedan en 0 y no se admite un valor negativo', () => {
		const open = openDatabase(join(dir, 'app.db'));
		opened = open;
		migrate(open.db, { migrationsFolder: migrationsUpTo('0022_login_navegador') });
		insertApp(open, 'lexvox', { categories: {} });
		open.sqlite.exec(`
			INSERT INTO user (id, email, name, created_at, updated_at) VALUES ('u1', 'a@b.es', 'A', 1000, 1000);
			INSERT INTO app_operations (id, app_id, key, name, kind, model, max_cost_micro, timeout_ms, capabilities, active, created_at, updated_at)
			VALUES ('aop1', 'app_lexvox', 'translate_eco', 'Traducir', 'chat', 'm/modelo', 1000, 180000,
			        '{"image_input":false,"structured_output":false,"tools":false}', 1, 1000, 1000);
			INSERT INTO ai_operations (id, user_id, app_id, app_operation_id, status, charged_micro, created_at, completed_at)
			VALUES ('op1', 'u1', 'app_lexvox', 'aop1', 'ok', 250, 2000, 2100);
		`);

		applyMigrations(open.sqlite, open.db, 'drizzle');

		expect(
			open.sqlite.prepare('SELECT charged_micro, limit_absorbed_micro FROM ai_operations').all()
		).toEqual([{ charged_micro: 250, limit_absorbed_micro: 0 }]);
		expect(() => {
			open.sqlite.exec('UPDATE ai_operations SET limit_absorbed_micro = -1');
		}).toThrow(/limit_absorbed_non_negative/);
	});
});

describe('spec 009: la migración 0024 añade las invitaciones sin tocar lo que ya había', () => {
	it('solo crea tres tablas: conserva cuentas y saldo, y exige una sola pendiente y un solo abono por invitación', () => {
		const open = openDatabase(join(dir, 'app.db'));
		opened = open;
		migrate(open.db, { migrationsFolder: migrationsUpTo('0023_limite_por_peticion') });
		open.sqlite.exec(`
			INSERT INTO user (id, email, name, created_at, updated_at) VALUES ('u1', 'a@b.es', 'A', 1000, 1000);
			INSERT INTO credit_buckets (id, user_id, kind, source, initial_micro, remaining_micro, expires_at, created_at)
			VALUES ('b1', 'u1', 'free', 'adjustment', 500, 500, 9000, 1000);
		`);
		const tablesBefore = namesOf(open, 'table');
		const schemaBefore = open.sqlite
			.prepare("select name, sql from sqlite_master where type = 'table' order by name")
			.all();

		applyMigrations(open.sqlite, open.db, migrationsUpTo('0024_invitaciones'));

		expect(namesOf(open, 'table').filter((name) => !tablesBefore.includes(name))).toEqual([
			'daily_cap_exemptions',
			'gift_buckets',
			'invitations'
		]);
		const schemaAfter = open.sqlite
			.prepare("select name, sql from sqlite_master where type = 'table' order by name")
			.all();
		expect(schemaAfter).toEqual(expect.arrayContaining(schemaBefore));
		expect(open.sqlite.prepare('SELECT remaining_micro FROM credit_buckets').all()).toEqual([
			{ remaining_micro: 500 }
		]);
		expect(open.sqlite.prepare('PRAGMA foreign_key_check').all()).toEqual([]);

		const insert = (id: string, status: string) =>
			open.sqlite
				.prepare(
					`INSERT INTO invitations (id, email, amount_micro, reason, admin_id, status, send_status, form_key,
					 created_at, last_sent_at, link_expires_at) VALUES (?, 'x@b.es', 0, 'alta', 'u1', ?, 'sent', ?, 1, 1, 2)`
				)
				.run(id, status, id);
		insert('i1', 'pending');
		insert('i2', 'revoked');
		expect(() => insert('i3', 'pending')).toThrow(/UNIQUE/);
		expect(() => insert('i4', 'otra')).toThrow(/status_enum/);
		open.sqlite.exec("INSERT INTO gift_buckets (bucket_id, invitation_id) VALUES ('b1', 'i1')");
		open.sqlite.exec(`
			INSERT INTO credit_buckets (id, user_id, kind, source, initial_micro, remaining_micro, expires_at, created_at)
			VALUES ('b2', 'u1', 'free', 'adjustment', 500, 500, 9000, 1000);
		`);
		expect(() => {
			open.sqlite.exec("INSERT INTO gift_buckets (bucket_id, invitation_id) VALUES ('b2', 'i1')");
		}).toThrow(/UNIQUE/);
	});
});

describe('spec 007: la migración 0025 añade el idioma y la moneda de la cuenta', () => {
	it('solo añade dos columnas nulas y conserva las cuentas', () => {
		const open = openDatabase(join(dir, 'app.db'));
		opened = open;
		migrate(open.db, { migrationsFolder: migrationsUpTo('0024_invitaciones') });
		open.sqlite.exec(
			"INSERT INTO user (id, email, name, created_at, updated_at) VALUES ('u1', 'a@b.es', 'A', 1000, 1000)"
		);
		const tablesBefore = namesOf(open, 'table');

		applyMigrations(open.sqlite, open.db, migrationsUpTo('0025_idioma_cuenta'));

		expect(namesOf(open, 'table')).toEqual(tablesBefore);
		expect(open.sqlite.prepare('SELECT email, locale, currency FROM user').all()).toEqual([
			{ email: 'a@b.es', locale: null, currency: null }
		]);
		expect(open.sqlite.prepare('PRAGMA foreign_key_check').all()).toEqual([]);
	});
});

describe('spec 007: la migración 0027 añade las traducciones legales', () => {
	it('solo añade una tabla y una columna nula, y conserva las aceptaciones', () => {
		const open = openDatabase(join(dir, 'app.db'));
		opened = open;
		migrate(open.db, { migrationsFolder: migrationsUpTo('0026_contenido_traducible') });
		open.sqlite.exec(
			"INSERT INTO user (id, email, name, created_at, updated_at) VALUES ('u1', 'a@b.es', 'A', 1000, 1000)"
		);
		open.sqlite.exec(
			"INSERT INTO terms_acceptances (id, user_id, document, version) VALUES ('t1', 'u1', 'terms', '2026-10-01')"
		);
		const tablesBefore = namesOf(open, 'table');

		applyMigrations(open.sqlite, open.db, migrationsUpTo('0027_legal_en_ingles'));

		expect(namesOf(open, 'table')).toEqual([...tablesBefore, 'legal_translations'].sort());
		expect(open.sqlite.prepare('SELECT id, locale FROM terms_acceptances').all()).toEqual([
			{ id: 't1', locale: null }
		]);
		expect(open.sqlite.prepare('PRAGMA foreign_key_check').all()).toEqual([]);
	});
});

describe('spec 007: la migración 0028 añade los tipos orientativos', () => {
	it('solo añade una tabla, que no admite tipos nulos ni fechas mal formadas', () => {
		const open = openDatabase(join(dir, 'app.db'));
		opened = open;
		migrate(open.db, { migrationsFolder: migrationsUpTo('0027_legal_en_ingles') });
		const tablesBefore = namesOf(open, 'table');

		applyMigrations(open.sqlite, open.db, migrationsUpTo('0028_monedas_orientativas'));

		expect(namesOf(open, 'table')).toEqual([...tablesBefore, 'currency_rates'].sort());
		const insert = (currency: string, rate: number, date: string) =>
			open.sqlite
				.prepare(
					'INSERT INTO currency_rates (currency, rate_ppm, ecb_date, fetched_at) VALUES (?, ?, ?, 1)'
				)
				.run(currency, rate, date);
		insert('USD', 1_069_500, '2026-12-24');
		expect(() => insert('GBP', 0, '2026-12-24')).toThrow(/rate_positive/);
		expect(() => insert('GBP', 1.5, '2026-12-24')).toThrow(/rate_positive|CHECK|datatype/);
		expect(() => insert('gbp', 1, '2026-12-24')).toThrow(/currency_form/);
		expect(() => insert('GBP', 1, 'ayer')).toThrow(/ecb_date_format/);
	});
});
