// Importación de apps por fichero (spec 005, IM-FR-09 a IM-FR-16, IM-FR-31): atómica, auditada y sin tocar lo que ya existe.
import { count, eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { creditsFixture, type CreditsFixture } from '../../../../../tests/builders/credits';
import {
	addOperation,
	appsTestContext,
	chatOperation,
	type AppsTestContext
} from '../../../../../tests/builders/apps';
import { SEEDED_APP_ID } from '../../../../../tests/setup/integration.global-setup';
import { eventsNamed } from '../../../../../tests/builders/fake-logger';
import { adminAudit } from '../audit/schema';
import { AppFile } from './domain/app-file/format';
import type { ImportLimits, OperationDecision } from './domain/app-file/plan';
import { importApp, previewImport } from './import-app';
import { appOperations, apps } from './schema';

const LIMITS: ImportLimits = {
	maxOperations: 50,
	maxOperationCostMicro: 250_000_000,
	maxMarginPpm: 4_000_000,
	maxTextChars: 200_000,
	maxImageMb: 10
};
const MODELS = new Set(['modelo/uno', 'modelo/dos']);

let f: CreditsFixture;
let ctx: AppsTestContext;

beforeEach(() => {
	f = creditsFixture(Date.UTC(2026, 10, 21, 9, 0, 0));
	ctx = appsTestContext(f.db, 5);
});

afterEach(() => {
	f.close();
});

function operation(key: string, overrides: Record<string, unknown> = {}): Record<string, unknown> {
	return {
		key,
		name: `Operación ${key}`,
		kind: 'chat',
		temperature_milli: 300,
		max_output_tokens: 80,
		timeout_ms: 30_000,
		capabilities: { image_input: false, structured_output: false, tools: false },
		limits: { max_text_chars: 4000 },
		proposal: { model: 'modelo/uno', fallback_models: ['modelo/dos'], max_cost_micro: 500_000 },
		...overrides
	};
}

function fileOf(slug: string, operations: Record<string, unknown>[]): AppFile {
	return AppFile.parse({
		format_version: 1,
		app: {
			slug,
			name: 'App de prueba',
			description: 'Descripción',
			client_types: ['desktop'],
			links: { landing: { type: 'internal' } },
			min_app_version: '1.0.0',
			enforce_version: true
		},
		sync_schema: { categories: { notes: { strategy: 'block' } } },
		operations
	});
}

const DECISION: OperationDecision = {
	active: false,
	model: 'modelo/uno',
	fallbackModels: [],
	maxCostMicro: 900_000,
	marginPpm: null,
	estimatedMaxCostMicroUsd: null,
	primaryModel: null,
	backupModel: null
};

function input(file: AppFile, decisions: Record<string, OperationDecision> = {}, reason = 'Alta') {
	return { file, decisions, reason, limits: LIMITS, knownModels: MODELS };
}

function counts() {
	return {
		apps: f.db.select({ n: count() }).from(apps).get()?.n ?? 0,
		operations: f.db.select({ n: count() }).from(appOperations).get()?.n ?? 0,
		imports:
			f.db.select({ n: count() }).from(adminAudit).where(eq(adminAudit.action, 'apps.import')).get()
				?.n ?? 0
	};
}

function operationsOf(slug: string) {
	const app = f.db.select().from(apps).where(eq(apps.slug, slug)).get();
	return f.db
		.select()
		.from(appOperations)
		.where(eq(appOperations.appId, app?.id ?? ''))
		.all();
}

describe('[BE-FR-102/CA3] importApp · app nueva (US1)', () => {
	it('crea la app y sus operaciones con los valores del administrador, no con los del fichero', () => {
		const file = fileOf('mi-app', [operation('a'), operation('b')]);
		const result = importApp(
			ctx.deps,
			ctx.adminId,
			input(file, {
				a: { ...DECISION, active: true, maxCostMicro: 900_000, model: 'modelo/dos' },
				b: { ...DECISION, active: false, maxCostMicro: 700_000, marginPpm: 3_000_000 }
			})
		);

		expect(result).toMatchObject({ appSlug: 'mi-app', created: true, added: ['a', 'b'] });
		const rows = operationsOf('mi-app');
		const a = rows.find((row) => row.key === 'a');
		const b = rows.find((row) => row.key === 'b');
		expect(a).toMatchObject({
			active: true,
			model: 'modelo/dos',
			maxCostMicro: 900_000,
			mode: 'libre'
		});
		expect(b).toMatchObject({ active: false, maxCostMicro: 700_000, marginOverridePpm: 3_000_000 });
		expect(a).toMatchObject({ temperatureMilli: 300, maxOutputTokens: 80, timeoutMs: 30_000 });
		const app = f.db.select().from(apps).where(eq(apps.slug, 'mi-app')).get();
		expect(app).toMatchObject({
			name: 'App de prueba',
			status: 'active',
			maintenanceActive: false,
			enforceVersion: true,
			minAppVersion: '1.0.0'
		});
	});

	it('sin decisiones deja las operaciones inactivas con la propuesta del fichero', () => {
		const file = fileOf('mi-app', [operation('a')]);
		importApp(ctx.deps, ctx.adminId, input(file));
		expect(operationsOf('mi-app')[0]).toMatchObject({
			active: false,
			model: 'modelo/uno',
			maxCostMicro: 500_000,
			fallbackModels: ['modelo/dos']
		});
	});

	it('[BE-FR-104/CA1] guarda una única entrada de auditoría con el motivo recortado y sin el contenido del fichero', () => {
		const file = fileOf('mi-app', [operation('a'), operation('b')]);
		const result = importApp(ctx.deps, ctx.adminId, input(file, {}, '  Alta de la app  '));

		expect(counts().imports).toBe(1);
		const entry = f.db.select().from(adminAudit).where(eq(adminAudit.id, result.entryId)).get();
		expect(entry).toMatchObject({
			action: 'apps.import',
			entity: 'app',
			entityId: result.appId,
			reason: 'Alta de la app'
		});
		expect(entry?.after).toEqual({ slug: 'mi-app', created: true, operations: ['a', 'b'] });
		const text = JSON.stringify(entry);
		expect(text).not.toContain('Descripción');
		expect(text).not.toContain('Operación a');
	});

	it('[BE-FR-104/CA2] emite el evento de confirmación sin nombres ni contenido', () => {
		importApp(ctx.deps, ctx.adminId, input(fileOf('mi-app', [operation('a'), operation('b')])));
		const [event] = eventsNamed(ctx.logger, 'apps.import.confirmed');
		expect(event?.fields).toEqual({ appSlug: 'mi-app', created: true, added: 2 });
	});

	it('una app sin operaciones se crea sola', () => {
		const result = importApp(ctx.deps, ctx.adminId, input(fileOf('vacia', [])));
		expect(result).toMatchObject({ created: true, added: [] });
		expect(operationsOf('vacia')).toEqual([]);
	});
});

describe('[BE-FR-102/CA5] importApp · rechazos sin escrituras', () => {
	it.each([
		['vacío', ''],
		['en blanco', '   '],
		['de 501 caracteres', 'm'.repeat(501)]
	])('con un motivo %s no crea ni audita nada', (_label, reason) => {
		const before = counts();
		expect(() =>
			importApp(ctx.deps, ctx.adminId, input(fileOf('mi-app', [operation('a')]), {}, reason))
		).toThrow(expect.objectContaining({ code: 'VALIDATION_ERROR', details: { field: 'reason' } }));
		expect(counts()).toEqual(before);
	});

	it('una operación activa sin modelo bloquea todo', () => {
		const before = counts();
		const file = fileOf('mi-app', [operation('a', { proposal: { max_cost_micro: 1 } })]);
		expect(() =>
			importApp(
				ctx.deps,
				ctx.adminId,
				input(file, { a: { ...DECISION, active: true, model: null } })
			)
		).toThrow(expect.objectContaining({ code: 'VALIDATION_ERROR' }));
		expect(counts()).toEqual(before);
	});

	it.each([
		['un tope por encima del máximo', { ...DECISION, maxCostMicro: 250_000_001 }],
		['un modelo fuera del catálogo', { ...DECISION, model: 'no/existe' }],
		['un margen por encima del máximo', { ...DECISION, marginPpm: 4_000_001 }]
	])('%s no deja crear nada', (_label, decision) => {
		const before = counts();
		const file = fileOf('mi-app', [operation('a'), operation('b')]);
		expect(() => importApp(ctx.deps, ctx.adminId, input(file, { b: decision }))).toThrow(
			expect.objectContaining({ code: 'VALIDATION_ERROR' })
		);
		expect(counts()).toEqual(before);
	});

	it('el error lleva las incidencias con su ruta y sin contenido', () => {
		const file = fileOf('mi-app', [operation('a')]);
		try {
			importApp(ctx.deps, ctx.adminId, input(file, { a: { ...DECISION, model: 'no/existe' } }));
			expect.unreachable();
		} catch (error) {
			expect(error).toMatchObject({
				code: 'VALIDATION_ERROR',
				details: {
					field: 'import',
					issues: [{ path: 'operations[0].proposal.model', code: 'model_unknown' }]
				}
			});
		}
	});

	it('todo o nada: si falla la auditoría dentro de la transacción no queda ni la app ni las operaciones', () => {
		const before = counts();
		const file = fileOf('mi-app', [operation('a'), operation('b')]);
		expect(() => importApp(ctx.deps, 'usr_inexistente', input(file))).toThrow();
		expect(counts()).toEqual(before);
		expect(eventsNamed(ctx.logger, 'apps.import.confirmed')).toEqual([]);
	});
});

describe('[BE-FR-102/CA2] previewImport', () => {
	it('no escribe nada y emite el evento con recuentos', () => {
		const before = counts();
		const plan = previewImport(ctx.deps, input(fileOf('mi-app', [operation('a'), operation('b')])));
		expect(plan.canConfirm).toBe(true);
		expect(counts()).toEqual(before);
		const [event] = eventsNamed(ctx.logger, 'apps.import.previewed');
		expect(event?.fields).toEqual({ appSlug: 'mi-app', operations: 2, newOperations: 2 });
	});

	it('refleja el estado actual: tras importar, todo existe y no hay nada que añadir', () => {
		const file = fileOf('mi-app', [operation('a')]);
		importApp(ctx.deps, ctx.adminId, input(file));
		const plan = previewImport(ctx.deps, input(file));
		expect(plan.app.exists).toBe(true);
		expect(plan.nothingToAdd).toBe(true);
	});
});

describe('[BE-FR-102/CA4] importApp · añadir a una app existente (US2)', () => {
	function secretarioRows() {
		return f.db.select().from(appOperations).where(eq(appOperations.appId, SEEDED_APP_ID)).all();
	}

	it('añade solo las operaciones nuevas de secretario y deja idénticas las 11 existentes', () => {
		const appBefore = f.db.select().from(apps).where(eq(apps.id, SEEDED_APP_ID)).get();
		const operationsBefore = secretarioRows();
		expect(operationsBefore).toHaveLength(11);

		// El fichero repite una existente con valores distintos a propósito y cambia la identidad: nada de eso se aplica.
		const file = AppFile.parse({
			format_version: 1,
			app: {
				slug: 'secretario',
				name: 'Otro nombre',
				client_types: ['web'],
				links: { landing: { type: 'internal' } }
			},
			sync_schema: { categories: { otra: { strategy: 'block' } } },
			operations: [
				operation('improve', {
					name: 'Cambiada',
					proposal: { model: 'modelo/dos', max_cost_micro: 1_000 }
				}),
				operation('describe_prompt'),
				operation('describe_snippet')
			]
		});
		const result = importApp(ctx.deps, ctx.adminId, input(file, {}, 'Añadir descripciones'));

		expect(result).toMatchObject({
			appId: SEEDED_APP_ID,
			created: false,
			added: ['describe_prompt', 'describe_snippet']
		});
		expect(f.db.select().from(apps).where(eq(apps.id, SEEDED_APP_ID)).get()).toEqual(appBefore);
		const operationsAfter = secretarioRows();
		expect(operationsAfter).toHaveLength(13);
		for (const before of operationsBefore) {
			expect(operationsAfter.find((row) => row.id === before.id)).toEqual(before);
		}
		const entry = f.db.select().from(adminAudit).where(eq(adminAudit.id, result.entryId)).get();
		expect(entry?.after).toEqual({
			slug: 'secretario',
			created: false,
			operations: ['describe_prompt', 'describe_snippet']
		});
	});

	it('dos confirmaciones seguidas: la segunda informa «nada que añadir» y no duplica', () => {
		const file = fileOf('mi-app', [operation('a'), operation('b')]);
		importApp(ctx.deps, ctx.adminId, input(file));
		const before = counts();

		try {
			importApp(ctx.deps, ctx.adminId, input(file));
			expect.unreachable();
		} catch (error) {
			expect(error).toMatchObject({
				code: 'VALIDATION_ERROR',
				details: { field: 'import', nothingToAdd: true }
			});
		}
		expect(counts()).toEqual(before);
	});

	it('una clave que aparece entre la vista previa y la confirmación se trata como existente', () => {
		const file = fileOf('mi-app', [operation('a'), operation('b')]);
		importApp(ctx.deps, ctx.adminId, input(fileOf('mi-app', [operation('a')])));
		const appId = f.db.select().from(apps).where(eq(apps.slug, 'mi-app')).get()?.id ?? '';

		const preview = previewImport(ctx.deps, input(file));
		expect(preview.operations.map((op) => [op.key, op.status])).toEqual([
			['a', 'exists'],
			['b', 'add']
		]);
		// Alguien crea `b` a mano antes de confirmar.
		addOperation(ctx, appId, chatOperation('b'));

		try {
			importApp(ctx.deps, ctx.adminId, input(file));
			expect.unreachable();
		} catch (error) {
			expect(error).toMatchObject({ details: { nothingToAdd: true } });
		}
		expect(
			operationsOf('mi-app')
				.map((row) => row.key)
				.sort()
		).toEqual(['a', 'b']);
	});

	it('la restricción única de la base es la red de seguridad si se cuela una clave repetida', () => {
		const file = fileOf('mi-app', [operation('a')]);
		importApp(ctx.deps, ctx.adminId, input(file));
		const before = counts();
		const appId = f.db.select().from(apps).where(eq(apps.slug, 'mi-app')).get()?.id ?? '';
		expect(() => addOperation(ctx, appId, chatOperation('a'))).toThrow(
			expect.objectContaining({ code: 'VALIDATION_ERROR' })
		);
		expect(counts().operations).toBe(before.operations);
	});
});
