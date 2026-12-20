// Alta local de LexVox (`scripts/seed-lexvox-local.mjs`; spec 002, LV-FR-01, LV-FR-02, LV-FR-04, LV-FR-14): sobre una base
// temporal migrada deja la app y sus 18 operaciones (15 de chat y 3 de voz), nace inactiva, es idempotente, se activa con
// `--activate` y se niega a ejecutarse en producción o sin una base indicada. El script es un proceso de Node aparte, como lo
// lanzará el propietario; necesita `src/lib/paraglide`, que genera el build (o `pnpm dev`), por eso se omite si falta.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import Database from 'better-sqlite3';
import { afterEach, describe, expect, it } from 'vitest';
import { z } from 'zod';

const ROOT = join(import.meta.dirname, '..', '..');
const SCRIPT = join('scripts', 'seed-lexvox-local.mjs');
const hasParaglide = existsSync(join(ROOT, 'src', 'lib', 'paraglide', 'messages.js'));
const dirs: string[] = [];

const SUMMARY = z.object({
	app: z.string(),
	appCreated: z.boolean(),
	operations: z.number(),
	operationsCreatedNow: z.number(),
	operationsActive: z.number(),
	usersCreatedNow: z.number()
});

function tempDb(): string {
	const dir = mkdtempSync(join(tmpdir(), 'lexvox-seed-'));
	dirs.push(dir);
	return join(dir, 'local.db');
}

/** `env` solo se pasa para forzar una variable (solo ella: el script se niega antes de leer nada más); sin él hereda el entorno. */
function seed(args: readonly string[], env?: Record<string, string>) {
	return spawnSync(process.execPath, [SCRIPT, ...args], {
		cwd: ROOT,
		encoding: 'utf8',
		...(env === undefined ? {} : { env })
	});
}

function summaryOf(stdout: string) {
	return SUMMARY.parse(JSON.parse(stdout.trim().split('\n').at(-1) ?? '{}'));
}

function rows<T>(path: string, sql: string, schema: z.ZodType<T>): T[] {
	const sqlite = new Database(path, { readonly: true });
	try {
		return z.array(schema).parse(sqlite.prepare(sql).all());
	} finally {
		sqlite.close();
	}
}

afterEach(() => {
	for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe.skipIf(!hasParaglide)('alta local de LexVox', () => {
	it('crea la app y 18 operaciones inactivas con sus parámetros', () => {
		const db = tempDb();
		const result = seed(['--db', db, '--migrate']);
		expect(result.status, result.stderr).toBe(0);
		const summary = summaryOf(result.stdout);
		expect(summary).toMatchObject({
			app: 'lexvox',
			appCreated: true,
			operations: 18,
			operationsCreatedNow: 18,
			operationsActive: 0
		});

		const operations = rows(
			db,
			"SELECT o.key, o.kind, o.timeout_ms, o.capabilities, o.margin_override_ppm, o.temperature_milli FROM app_operations o JOIN apps a ON a.id = o.app_id WHERE a.slug = 'lexvox'",
			z.object({
				key: z.string(),
				kind: z.string(),
				timeout_ms: z.number(),
				capabilities: z.string(),
				margin_override_ppm: z.number().nullable(),
				temperature_milli: z.number()
			})
		);
		const byKey = new Map(operations.map((operation) => [operation.key, operation]));
		for (const task of ['translate', 'glossary', 'vision', 'script', 'layout']) {
			for (const level of ['eco', 'balanced', 'max']) {
				const operation = byKey.get(`${task}_${level}`);
				expect(operation?.kind).toBe('chat');
				expect(operation?.timeout_ms).toBe(180_000);
				expect(operation?.temperature_milli).toBe(task === 'script' ? 700 : 200);
				expect(JSON.parse(operation?.capabilities ?? '{}')).toMatchObject({
					image_input: task === 'vision'
				});
			}
		}
		for (const key of ['speech_eco', 'speech_balanced', 'speech_max']) {
			const operation = byKey.get(key);
			expect(operation?.kind).toBe('speech');
			expect(operation?.timeout_ms).toBe(120_000);
			expect(operation?.margin_override_ppm).toBe(1_500_000);
		}

		const [app] = rows(
			db,
			"SELECT settings_overrides FROM apps WHERE slug = 'lexvox'",
			z.object({ settings_overrides: z.string() })
		);
		expect(JSON.parse(app?.settings_overrides ?? '{}')).toEqual({
			ai_requests_per_minute: 120,
			max_text_chars: 100_000,
			max_image_mb: 2
		});
	});

	it('es idempotente: una segunda ejecución no crea nada ni falla', () => {
		const db = tempDb();
		expect(seed(['--db', db, '--migrate']).status).toBe(0);
		const second = seed(['--db', db]);
		expect(second.status, second.stderr).toBe(0);
		expect(summaryOf(second.stdout)).toMatchObject({
			appCreated: false,
			operations: 18,
			operationsCreatedNow: 0
		});
		expect(
			rows(
				db,
				"SELECT COUNT(*) AS n FROM apps WHERE slug = 'lexvox'",
				z.object({ n: z.number() })
			)[0]?.n
		).toBe(1);
	});

	it('con --activate las operaciones nuevas nacen activas', () => {
		const db = tempDb();
		const result = seed(['--db', db, '--migrate', '--activate']);
		expect(result.status, result.stderr).toBe(0);
		expect(summaryOf(result.stdout)).toMatchObject({ operations: 18, operationsActive: 18 });
	});

	it('con --with-users crea tres cuentas de prueba una sola vez', () => {
		const db = tempDb();
		const first = seed(['--db', db, '--migrate', '--with-users']);
		expect(first.status, first.stderr).toBe(0);
		expect(summaryOf(first.stdout).usersCreatedNow).toBe(3);
		expect(summaryOf(seed(['--db', db, '--with-users']).stdout).usersCreatedNow).toBe(0);
	});

	it('no imprime la contraseña de prueba ni ningún secreto', () => {
		const db = tempDb();
		const result = seed(['--db', db, '--migrate', '--with-users']);
		expect(result.stdout + result.stderr).not.toMatch(/contraseña|password|secret|key/i);
	});

	it('se niega a ejecutarse con APP_ENV=production y no crea la base', () => {
		const db = tempDb();
		const result = seed(['--db', db, '--migrate'], { APP_ENV: 'production' });
		expect(result.status).toBe(1);
		expect(result.stderr).toContain('APP_ENV=production');
		expect(existsSync(db)).toBe(false);
	});

	it('exige --db y una base existente salvo con --migrate', () => {
		const withoutDb = seed([]);
		expect(withoutDb.status).toBe(1);
		expect(withoutDb.stderr).toContain('--db');
		const missing = seed(['--db', tempDb()]);
		expect(missing.status).toBe(1);
		expect(missing.stderr).toContain('--migrate');
	});
});
