// Alta local de LexVox (spec 002; `docs/operaciones/lexvox-configuracion.md`, sección 8): crea, sobre una base SQLite LOCAL,
// la app `lexvox`, sus 15 operaciones de chat libre y las 3 de voz, y sube el límite global de peticiones por minuto si hace
// falta. Usa los mismos servicios que el panel de administración (`apps/index.ts`), así que todo queda auditado y validado
// igual que un alta manual. Sirve para probar LexVox contra una instancia real con simuladores; NO toca producción: se niega
// a ejecutarse con APP_ENV=production y exige una base indicada de forma explícita.
//
// Uso:   node scripts/seed-lexvox-local.mjs --db <ruta-de-la-base> [--migrate] [--activate] [--with-users]
//   --db <ruta>    Base SQLite local (obligatoria). Sin `--migrate` debe existir y estar migrada y sembrada.
//   --migrate      Crea la base si falta, aplica las migraciones de `drizzle/` y los datos iniciales (como al arrancar la app).
//   --activate     Las operaciones nuevas nacen activas (para pruebas con simuladores). Sin él, nacen INACTIVAS.
//   --with-users   Crea 3 cuentas de prueba verificadas con saldo 0, bajo y normal (como `perf-seed`).
// Es idempotente: lo que ya existe no se duplica ni se modifica (tampoco se activa).
// Solo imprime un resumen: la contraseña de prueba solo existe en la base local y no se registra ningún secreto.
import { existsSync, mkdirSync } from 'node:fs';
import { register } from 'node:module';
import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

register('./ts-lib-resolver.mjs', pathToFileURL(import.meta.filename));

const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const option = (name) => {
	const at = args.indexOf(`--${name}`);
	return at >= 0 ? args[at + 1] : undefined;
};

function refuse(message) {
	console.error(`seed-lexvox-local: ${message}`);
	process.exit(1);
}

// --- Protecciones: nunca producción, nunca sin una base indicada a propósito -----------------------------------------------
if (process.env.APP_ENV === 'production') {
	refuse('se niega a ejecutarse con APP_ENV=production (solo instancias locales).');
}
const dbArg = option('db');
if (dbArg === undefined || dbArg.startsWith('--') || dbArg.trim() === '') {
	refuse(
		'falta --db <ruta-de-la-base>. Uso: node scripts/seed-lexvox-local.mjs --db <ruta> [--migrate] [--activate] [--with-users]'
	);
}
if (/^[a-z][a-z0-9+.-]*:\/\//i.test(dbArg) || dbArg.startsWith('\\\\')) {
	refuse('la base debe ser un fichero local (no una URL ni una ruta de red).');
}
const databasePath = resolve(dbArg);
const migrate = flag('migrate');
if (!existsSync(databasePath) && !migrate) {
	refuse(`la base ${databasePath} no existe: crea una migrada con la app o añade --migrate.`);
}

// --- Servicios de la aplicación --------------------------------------------------------------------------------------------
const { openDatabase } = await import('../src/lib/server/db/client.ts');
const { applyMigrations } = await import('../src/lib/server/db/migrate.ts');
const { seedDefaults } = await import('../src/lib/server/seed.ts');
const { createApp, createOperation, getSetting, updateSetting } =
	await import('../src/lib/server/features/apps/index.ts');
const { createIdGenerator } = await import('../src/lib/server/shared/ids.ts');
const { createSystemClock } = await import('../src/lib/server/adapters/clock/clock.ts');

mkdirSync(dirname(databasePath), { recursive: true });
const { sqlite, db } = openDatabase(databasePath);
const clock = createSystemClock();
const ids = createIdGenerator();
/** Registro mudo: el resumen es lo único que se imprime. */
const logger = {
	emit() {},
	child() {
		return logger;
	}
};
const deps = { db, logger, clock, ids };

if (migrate) {
	applyMigrations(sqlite, db, 'drizzle');
	seedDefaults(db, clock, ids);
}
const hasApps = sqlite
	.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'apps'")
	.get();
if (hasApps === undefined) refuse('la base no está migrada (falta la tabla apps): usa --migrate.');

// --- Datos de LexVox (iguales a `docs/operaciones/lexvox-configuracion.md` y a `tests/builders/lexvox.ts`) -----------------
const SLUG = 'lexvox';
const REQUESTS_PER_MINUTE = 120;
const LIMITS = {
	ai_requests_per_minute: REQUESTS_PER_MINUTE,
	max_text_chars: 100_000,
	max_image_mb: 2
};
const TASKS = ['translate', 'glossary', 'vision', 'script', 'layout'];
const LEVELS = ['eco', 'balanced', 'max'];
/** Propuesta de partida: el propietario elige los modelos definitivos en el panel. */
const MODELS = {
	eco: { model: 'mistralai/mistral-small', fallback: 'openai/gpt-5.6-luna' },
	balanced: { model: 'openai/gpt-5.6-luna', fallback: 'mistralai/mistral-small' },
	max: { model: 'anthropic/claude-haiku-5.5', fallback: 'openai/gpt-5.6-luna' }
};
const TEMPERATURE_MILLI = { translate: 200, glossary: 200, vision: 200, script: 700, layout: 200 };
const CHAT_TIMEOUT_MS = 180_000;
const SPEECH_TIMEOUT_MS = 120_000;
/** Margen propio de la voz (decisión del propietario, 2026-12-20): multiplicador 1,5 = 1 500 000 ppm. */
const SPEECH_MARGIN_PPM = 1_500_000;
const SPEECH = {
	// Solo Gemini (ADR 0014): los modelos de OpenAI de /audio/speech se retiran el 2027-01-06.
	speech_eco: {
		provider: 'gemini',
		model: 'gemini-3.8-flash-lite-tts',
		maxSpeakers: 2,
		maxTurns: 12,
		maxChars: 2_500,
		speed: false
	},
	speech_balanced: {
		provider: 'gemini',
		model: 'gemini-3.8-flash-tts',
		maxSpeakers: 2,
		maxTurns: 12,
		maxChars: 2_500,
		speed: false
	},
	speech_max: {
		provider: 'gemini',
		model: 'gemini-3.8-flash-tts',
		maxSpeakers: 2,
		maxTurns: 12,
		maxChars: 2_500,
		speed: false
	}
};

// --- Administrador que firma las altas (la auditoría lo referencia; solo puede haber uno) ------------------------------------
const now = clock.now();
let adminId = sqlite.prepare("SELECT id FROM user WHERE role = 'admin' LIMIT 1").get()?.id;
let createdAdmin = false;
if (adminId === undefined) {
	adminId = 'usr_admin_lexvox_local';
	sqlite
		.prepare(
			"INSERT INTO user (id, name, email, email_normalized, email_verified, role, created_at, updated_at) VALUES (?, 'Administrador local', 'admin@lexvox-local.test', 'admin@lexvox-local.test', 1, 'admin', ?, ?)"
		)
		.run(adminId, now, now);
	createdAdmin = true;
}

// --- Ajuste global previo: una app no puede superar el global de peticiones por minuto -----------------------------------
const currentGlobal = Number(getSetting(deps, 'ai_requests_per_minute'));
if (!(currentGlobal >= REQUESTS_PER_MINUTE)) {
	updateSetting(deps, {
		actorId: adminId,
		key: 'ai_requests_per_minute',
		value: REQUESTS_PER_MINUTE,
		reason: 'Alta local de LexVox: hasta 120 peticiones por minuto'
	});
}

// --- La app ----------------------------------------------------------------------------------------------------------------
let appId = sqlite.prepare('SELECT id FROM apps WHERE slug = ?').get(SLUG)?.id;
const appExisted = appId !== undefined;
if (!appExisted) {
	appId = createApp(deps, adminId, {
		slug: SLUG,
		name: 'LexVox',
		description: 'App de escritorio que traduce libros y crea podcasts',
		clientTypes: ['desktop'],
		links: { landing: { type: 'internal' } },
		// LexVox no sincroniza documentos, pero el esquema exige al menos una categoría.
		syncSchema: { categories: { notas: { strategy: 'block' } } },
		allowedOrigins: [],
		enforceVersion: false,
		settingsOverrides: { ...LIMITS }
	}).id;
}

// --- Operaciones: solo las que faltan ------------------------------------------------------------------------------------
const activate = flag('activate');
const existingKeys = new Set(
	sqlite
		.prepare('SELECT key FROM app_operations WHERE app_id = ?')
		.all(appId)
		.map((row) => row.key)
);
let created = 0;
function addOperation(input) {
	if (existingKeys.has(input.key)) return;
	createOperation(deps, adminId, appId, {
		...input,
		active: activate,
		reason: 'Alta local de LexVox para pruebas'
	});
	existingKeys.add(input.key);
	created += 1;
}
for (const task of TASKS) {
	for (const level of LEVELS) {
		addOperation({
			key: `${task}_${level}`,
			name: `${task} ${level}`,
			kind: 'chat',
			mode: 'libre',
			model: MODELS[level].model,
			fallbackModels: [MODELS[level].fallback],
			temperatureMilli: TEMPERATURE_MILLI[task],
			maxOutputTokens: task === 'script' ? 6_000 : 4_000,
			maxCostMicro: 500_000_000,
			timeoutMs: CHAT_TIMEOUT_MS,
			capabilities: { image_input: task === 'vision', structured_output: false, tools: false }
		});
	}
}
for (const [key, spec] of Object.entries(SPEECH)) {
	addOperation({
		key,
		name: key,
		kind: 'speech',
		mode: 'libre',
		model: spec.model,
		marginOverridePpm: SPEECH_MARGIN_PPM,
		maxCostMicro: 500_000_000,
		timeoutMs: SPEECH_TIMEOUT_MS,
		capabilities: { image_input: false, structured_output: false, tools: false },
		speechConfig: {
			provider: spec.provider,
			maxSpeakers: spec.maxSpeakers,
			maxTurnsPerRequest: spec.maxTurns,
			maxCharsPerRequest: spec.maxChars,
			supportsSpeed: spec.speed,
			sampleRate: 24_000,
			languages: ['es', 'en']
		}
	});
}

// --- Cuentas de prueba (opcional): saldo 0, bajo y normal, como `perf-seed` ------------------------------------------------
let users = 0;
if (flag('with-users')) {
	const { hashPassword } = await import('better-auth/crypto');
	/** Contraseña de las cuentas de prueba: no es un secreto, solo existe en esta base local. */
	const password = await hashPassword('contraseña-lexvox-123');
	const accounts = [
		{ id: 'usr_lexvox_sin_saldo', email: 'lexvox-sin-saldo@ejemplo.test', balance: 0 },
		{ id: 'usr_lexvox_saldo_bajo', email: 'lexvox-saldo-bajo@ejemplo.test', balance: 500_000 },
		{
			id: 'usr_lexvox_saldo_normal',
			email: 'lexvox-saldo-normal@ejemplo.test',
			balance: 1_000_000_000
		}
	];
	const legal = sqlite
		.prepare(
			"SELECT document, version FROM legal_documents WHERE document IN ('terms', 'privacy', 'aup') ORDER BY published_at DESC"
		)
		.all();
	const latest = new Map();
	for (const row of legal) if (!latest.has(row.document)) latest.set(row.document, row.version);
	sqlite.transaction(() => {
		for (const account of accounts) {
			if (sqlite.prepare('SELECT 1 FROM user WHERE id = ?').get(account.id) !== undefined) continue;
			sqlite
				.prepare(
					"INSERT INTO user (id, name, email, email_normalized, email_verified, role, created_at, updated_at) VALUES (?, ?, ?, ?, 1, 'user', ?, ?)"
				)
				.run(account.id, account.id, account.email, account.email, now, now);
			sqlite
				.prepare(
					"INSERT INTO account (id, user_id, account_id, provider_id, password, created_at, updated_at) VALUES (?, ?, ?, 'credential', ?, ?, ?)"
				)
				.run(`acc_${account.id}`, account.id, account.id, password, now, now);
			if (account.balance > 0) {
				sqlite
					.prepare(
						"INSERT INTO credit_buckets (id, user_id, kind, source, initial_micro, remaining_micro, expires_at, simulated, created_at) VALUES (?, ?, 'free', 'welcome', ?, ?, ?, 0, ?)"
					)
					.run(
						`bkt_${account.id}`,
						account.id,
						account.balance,
						account.balance,
						now + 30 * 86_400_000,
						now
					);
			}
			for (const [document, version] of latest) {
				sqlite
					.prepare(
						'INSERT INTO terms_acceptances (id, user_id, document, version, accepted_at, ip, app_id) VALUES (?, ?, ?, ?, ?, NULL, NULL)'
					)
					.run(`acc_${document}_${account.id}`, account.id, document, version, now);
			}
			users += 1;
		}
	})();
}

const total = sqlite
	.prepare('SELECT COUNT(*) AS n, SUM(active) AS active FROM app_operations WHERE app_id = ?')
	.get(appId);
console.log(
	JSON.stringify({
		app: SLUG,
		appCreated: !appExisted,
		adminCreated: createdAdmin,
		operations: total.n,
		operationsCreatedNow: created,
		operationsActive: total.active ?? 0,
		usersCreatedNow: users
	})
);
sqlite.close();
