// Prepara una BD plantilla una vez por ejecución (T035, T083, T390): la migra con `migrateDatabase`, la misma función
// que usa el arranque, y aplica los datos iniciales. Las pruebas de integración copian este fichero en vez de migrar
// y sembrar en cada prueba (`tests/builders/database.ts`).
import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { openDatabase } from '$lib/server/db/client';
import { migrateDatabase } from '$lib/server/db/migrate';
import { seedDefaults } from '$lib/server/seed';
import { createIdGenerator } from '$lib/server/shared/ids';
import { fixedClock } from '../builders/apps';
import { createFakeLogger } from '../builders/fake-logger';

export const TEMPLATE_DIR = join('tests', '.tmp', 'integration');
export const TEMPLATE_DB = join(TEMPLATE_DIR, 'template.db');

/** Identificador fijo de la app `secretario` que siembra el _seed_ (T080). */
export const SEEDED_APP_ID = 'app_secretario';

// En Windows el borrado puede chocar con un handle recién cerrado (EPERM/EBUSY); se reintenta antes de fallar.
function removeTemplateDir(): void {
	rmSync(TEMPLATE_DIR, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
}

export default async function setup(): Promise<() => void> {
	removeTemplateDir();
	mkdirSync(TEMPLATE_DIR, { recursive: true });
	const { sqlite, db } = openDatabase(TEMPLATE_DB);
	await migrateDatabase({
		sqlite,
		db,
		migrationsFolder: 'drizzle',
		databasePath: TEMPLATE_DB,
		backupDir: join(TEMPLATE_DIR, 'pre-migrate'),
		keepBackups: 1,
		version: 'integration',
		logger: createFakeLogger()
	});
	// La plantilla se siembra con el reloj de las pruebas (TEST_NOW): las versiones legales quedan vigentes en ese instante.
	// Con el reloj real, cualquier fecha fija de las pruebas anterior a hoy dejaba la versión sin publicar (LEGAL_VERSION_CHANGED).
	// La producción no regala saldo (`welcome_credits` = 0, spec 002 LV-FR-03), pero la mayoría de las pruebas de datos se financian
	// con la bolsa de bienvenida: la plantilla la fija a 1.000 créditos y las pruebas del caso 0 la ponen a 0 en su BD.
	seedDefaults(db, fixedClock(), createIdGenerator(), { welcomeCredits: 1_000_000_000 });
	sqlite.pragma('wal_checkpoint(TRUNCATE)');
	sqlite.close();
	return () => {
		removeTemplateDir();
	};
}
