// Exportación de una app (spec 005, IM-FR-21 a IM-FR-24) y ida y vuelta con la importación.
import { count } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { creditsFixture, type CreditsFixture } from '../../../../../tests/builders/credits';
import { appsTestContext, type AppsTestContext } from '../../../../../tests/builders/apps';
import { eventsNamed } from '../../../../../tests/builders/fake-logger';
import { adminAudit } from '../audit/schema';
import { AppFile } from './domain/app-file/format';
import { parseAppFileText } from './domain/app-file/parse';
import type { ImportLimits } from './domain/app-file/plan';
import { exportApp } from './export-app';
import { importApp } from './import-app';
import { appOperations, apps } from './schema';

const LIMITS: ImportLimits = {
	maxOperations: 50,
	maxOperationCostMicro: 250_000_000,
	maxMarginPpm: 4_000_000,
	maxTextChars: 200_000,
	maxImageMb: 10
};

let f: CreditsFixture;
let ctx: AppsTestContext;

beforeEach(() => {
	f = creditsFixture(Date.UTC(2026, 10, 21, 9, 0, 0));
	ctx = appsTestContext(f.db, 7);
});

afterEach(() => {
	f.close();
});

function exported(slug: string) {
	const result = exportApp(ctx.deps, slug);
	if (!result.ok) throw new Error(`la exportación falló: ${JSON.stringify(result.issues)}`);
	return result;
}

describe('[BE-FR-103/CA2] exportApp', () => {
	it('exporta secretario con sus 11 operaciones en el formato, sin ids ni fechas', () => {
		const { file, omitted } = exported('secretario');
		expect(AppFile.safeParse(file).success).toBe(true);
		expect(file.app.slug).toBe('secretario');
		expect(file.operations).toHaveLength(11);
		expect(omitted).toEqual([]);
		const text = JSON.stringify(file);
		for (const forbidden of ['app_secretario', 'created_at', 'updated_at', 'maintenance']) {
			expect(text, forbidden).not.toContain(forbidden);
		}
		expect(file.operations.find((op) => op.key === 'improve')?.proposal?.max_cost_micro).toBe(
			12_000_000
		);
	});

	it('lo exportado, convertido a texto, lo lee el importador sin incidencias', () => {
		const { file } = exported('secretario');
		const parsed = parseAppFileText(JSON.stringify(file));
		expect(parsed.ok ? [] : parsed.issues).toEqual([]);
		expect(parsed.ok).toBe(true);
	});

	it('una app que no existe lanza UNKNOWN_APP', () => {
		expect(() => exportApp(ctx.deps, 'no-existe')).toThrow(
			expect.objectContaining({ code: 'UNKNOWN_APP' })
		);
	});

	it('emite el evento con recuentos y no escribe auditoría ni filas', () => {
		const auditsBefore = f.db.select({ n: count() }).from(adminAudit).get()?.n ?? 0;
		exported('secretario');
		const [event] = eventsNamed(ctx.logger, 'apps.export.downloaded');
		expect(event?.fields).toEqual({ appSlug: 'secretario', operations: 11 });
		expect(f.db.select({ n: count() }).from(adminAudit).get()?.n ?? 0).toBe(auditsBefore);
	});
});

describe('[BE-FR-103/CA2] ida y vuelta (US3)', () => {
	it('exportar secretario e importarlo con otro slug reproduce la app y sus operaciones', () => {
		const { file } = exported('secretario');
		const copy = AppFile.parse({ ...file, app: { ...file.app, slug: 'secretario-copia' } });
		const models = new Set(
			file.operations.flatMap((op) => [
				...(op.proposal?.model ? [op.proposal.model] : []),
				...(op.proposal?.fallback_models ?? []),
				...(op.transcription_config
					? [
							op.transcription_config.primary.model,
							...(op.transcription_config.backup ? [op.transcription_config.backup.model] : [])
						]
					: [])
			])
		);
		const result = importApp(ctx.deps, ctx.adminId, {
			file: copy,
			reason: 'Copia de seguridad',
			limits: LIMITS,
			knownModels: models
		});
		expect(result).toMatchObject({ created: true });
		expect(result.added).toHaveLength(11);
		const again = exported('secretario-copia');
		expect(again.file.operations).toEqual(file.operations);
		expect(again.file.sync_schema).toEqual(file.sync_schema);
		expect(f.db.select({ n: count() }).from(apps).get()?.n).toBe(2);
		expect(f.db.select({ n: count() }).from(appOperations).get()?.n).toBe(22);
	});
});

describe('[spec 007] el fichero de apps no lleva traducciones', () => {
	it('exporta lo mismo aunque la app y sus operaciones tengan traducciones', () => {
		const before = exported('secretario').file;
		f.db
			.update(apps)
			.set({ translations: { en: { name: 'Secretary AI' } } })
			.run();
		f.db
			.update(appOperations)
			.set({ translations: { en: { name: 'Improve' } } })
			.run();

		const after = exported('secretario').file;
		expect(after).toEqual(before);
		expect(JSON.stringify(after)).not.toContain('Secretary AI');
	});
});
