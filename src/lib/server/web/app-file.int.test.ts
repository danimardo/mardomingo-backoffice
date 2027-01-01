// Acciones de importación de apps (spec 005, IM-FR-05 a IM-FR-16, IM-FR-26, IM-FR-31) con SQLite real: la vista previa no escribe,
// la confirmación revalida todo lo que llega del formulario y el registro no lleva contenido del fichero.
import { count } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { creditsFixture, type CreditsFixture } from '../../../../tests/builders/credits';
import { appsTestContext, type AppsTestContext } from '../../../../tests/builders/apps';
import { eventsNamed } from '../../../../tests/builders/fake-logger';
import { modelCache } from '$lib/server/features/ai/schema';
import { appOperations, apps } from '$lib/server/features/apps/schema';
import { toEpochMs } from '$lib/shared/time';
import { confirmImport, previewImportForm } from './app-file';

let f: CreditsFixture;
let ctx: AppsTestContext;

beforeEach(() => {
	f = creditsFixture(Date.UTC(2026, 10, 21, 9, 0, 0));
	ctx = appsTestContext(f.db, 9);
	for (const modelId of ['modelo/uno', 'modelo/dos']) {
		f.db
			.insert(modelCache)
			.values({
				modelId,
				pricing: { inputPerMTokMicroUsd: 1, outputPerMTokMicroUsd: 2 },
				modalities: ['text'],
				supportedParameters: [],
				fetchedAt: toEpochMs(1_792_879_200_000)
			})
			.run();
	}
});

afterEach(() => {
	f.close();
});

const composition = () => ({ db: f.db, apps: ctx.deps });

function fileJson(
	overrides: Record<string, unknown> = {},
	operations: unknown[] = [operation('a')]
) {
	return JSON.stringify({
		format_version: 1,
		app: {
			slug: 'mi-app',
			name: 'Mi app',
			client_types: ['desktop'],
			links: { landing: { type: 'internal' } }
		},
		sync_schema: { categories: { notes: { strategy: 'block' } } },
		operations,
		...overrides
	});
}

function operation(key: string, overrides: Record<string, unknown> = {}) {
	return {
		key,
		name: `Operación ${key}`,
		kind: 'chat',
		max_output_tokens: 80,
		timeout_ms: 30_000,
		capabilities: { image_input: false, structured_output: false, tools: false },
		proposal: { model: 'modelo/uno', max_cost_micro: 500_000 },
		...overrides
	};
}

function pasted(text: string): FormData {
	const form = new FormData();
	form.set('texto', text);
	return form;
}

function confirmForm(documento: string, fields: Record<string, string> = {}): FormData {
	const form = new FormData();
	form.set('documento', documento);
	form.set('motivo', 'Alta de la app');
	for (const [key, value] of Object.entries(fields)) form.set(key, value);
	return form;
}

function counts() {
	return {
		apps: f.db.select({ n: count() }).from(apps).get()?.n ?? 0,
		operations: f.db.select({ n: count() }).from(appOperations).get()?.n ?? 0
	};
}

async function previewDocument(text: string): Promise<string> {
	const outcome = await previewImportForm(composition(), pasted(text));
	if (outcome.kind !== 'preview') throw new Error('se esperaba una vista previa');
	return outcome.view.documento;
}

describe('[BE-FR-101/CA3] previsualizar', () => {
	it('muestra lo que se añadiría y no escribe nada', async () => {
		const before = counts();
		const outcome = await previewImportForm(composition(), pasted(fileJson()));
		expect(outcome.kind).toBe('preview');
		if (outcome.kind === 'preview') {
			expect(outcome.view.plan.canConfirm).toBe(true);
			expect(outcome.view.plan.operations[0]?.status).toBe('add');
		}
		expect(counts()).toEqual(before);
		expect(eventsNamed(ctx.logger, 'apps.import.previewed')).toHaveLength(1);
	});

	it('un modelo desconocido no se rechaza: aparece en la vista previa para corregirlo', async () => {
		const text = fileJson({}, [
			operation('a', { proposal: { model: 'no/existe', max_cost_micro: 1 } })
		]);
		const outcome = await previewImportForm(composition(), pasted(text));
		expect(outcome.kind).toBe('preview');
		if (outcome.kind === 'preview') {
			expect(outcome.view.plan.canConfirm).toBe(false);
			expect(outcome.view.plan.operations[0]?.issues[0]?.code).toBe('model_unknown');
		}
	});

	it.each([
		['JSON roto', '{ no es json', 'invalid_json'],
		['campo desconocido', fileJson({ extra: 1 }), 'unknown_field'],
		['versión 2', fileJson({ format_version: 2 }), 'format_version'],
		['modo plantilla', fileJson({}, [operation('a', { mode: 'plantilla' })]), 'mode_unsupported'],
		['clave repetida', fileJson({}, [operation('a'), operation('a')]), 'duplicate_key']
	])('rechaza %s, registra solo el motivo y no escribe', async (_label, text, reason) => {
		const before = counts();
		const outcome = await previewImportForm(composition(), pasted(text));
		expect(outcome).toMatchObject({ kind: 'rejected', reason });
		expect(counts()).toEqual(before);
		const [event] = eventsNamed(ctx.logger, 'apps.import.rejected');
		expect(event?.fields).toEqual({ reason });
		expect(JSON.stringify(ctx.logger.events)).not.toContain('Operación a');
	});

	it('rechaza un fichero por encima del tamaño máximo sin leerlo', async () => {
		const form = new FormData();
		form.set('fichero', new File(['x'.repeat(256 * 1024 + 1)], 'grande.json'));
		const outcome = await previewImportForm(composition(), form);
		expect(outcome).toMatchObject({ kind: 'rejected', reason: 'too_large' });
	});

	it('rechaza más operaciones que el máximo', async () => {
		const many = Array.from({ length: 51 }, (_unused, index) => operation(`op${String(index)}`));
		const outcome = await previewImportForm(composition(), pasted(fileJson({}, many)));
		expect(outcome).toMatchObject({ kind: 'rejected', reason: 'too_many_operations' });
	});

	it('sin fichero ni texto avisa de que falta, sin registrar rechazo', async () => {
		const outcome = await previewImportForm(composition(), new FormData());
		expect(outcome).toMatchObject({ kind: 'rejected', reason: 'empty' });
		expect(eventsNamed(ctx.logger, 'apps.import.rejected')).toEqual([]);
	});
});

describe('[BE-FR-102/CA3] confirmar', () => {
	it('importa con lo que decide el administrador y no con lo que dice el fichero', async () => {
		const documento = await previewDocument(fileJson());
		const outcome = confirmImport(
			composition(),
			ctx.adminId,
			confirmForm(documento, {
				'op.a.activa': 'true',
				'op.a.modelo': 'modelo/dos',
				'op.a.tope': '900000'
			})
		);
		expect(outcome.kind).toBe('done');
		const row = f.db
			.select()
			.from(appOperations)
			.all()
			.find((op) => op.key === 'a');
		expect(row).toMatchObject({ active: true, model: 'modelo/dos', maxCostMicro: 900_000 });
	});

	it('importa una operación de voz con su modelo de Gemini, sin el prefijo de OpenRouter', async () => {
		const voice = operation('voz', {
			kind: 'speech',
			max_output_tokens: null,
			speech_config: {
				provider: 'gemini',
				maxSpeakers: 2,
				maxTurnsPerRequest: 12,
				maxCharsPerRequest: 2_500,
				supportsSpeed: false,
				sampleRate: 24_000,
				languages: ['es']
			},
			proposal: { model: 'google/gemini-3.8-flash-tts', max_cost_micro: 1 }
		});
		const documento = await previewDocument(fileJson({}, [voice]));
		const confirm = (modelo: string) =>
			confirmImport(
				composition(),
				ctx.adminId,
				confirmForm(documento, {
					'op.voz.activa': 'true',
					'op.voz.modelo': modelo,
					'op.voz.tope': '900000'
				})
			);

		// Un modelo del catálogo que no es de voz no pasa.
		const before = counts();
		expect(confirm('modelo/dos')).toMatchObject({ kind: 'preview', formError: 'import' });
		expect(counts()).toEqual(before);
		expect(eventsNamed(ctx.logger, 'apps.import.rejected').at(-1)?.fields).toEqual({
			reason: 'model_unknown'
		});

		expect(confirm('google/gemini-3.8-flash-lite-tts').kind).toBe('done');
		const row = f.db
			.select()
			.from(appOperations)
			.all()
			.find((op) => op.key === 'voz');
		expect(row).toMatchObject({ active: true, model: 'gemini-3.8-flash-lite-tts' });
	});

	it('un documento oculto manipulado se revalida: importes y modelos fuera de límites no pasan', async () => {
		const documento = await previewDocument(fileJson());
		const before = counts();
		for (const fields of [
			{ 'op.a.modelo': 'no/existe', 'op.a.tope': '1' },
			{ 'op.a.modelo': 'modelo/uno', 'op.a.tope': '999999999999' },
			{ 'op.a.modelo': 'modelo/uno', 'op.a.tope': '1', 'op.a.margen': '99999999' }
		]) {
			const outcome = confirmImport(composition(), ctx.adminId, confirmForm(documento, fields));
			expect(outcome.kind).toBe('preview');
		}
		expect(counts()).toEqual(before);
	});

	it('un documento que ya no es un fichero válido se rechaza', () => {
		const before = counts();
		const outcome = confirmImport(
			composition(),
			ctx.adminId,
			confirmForm(fileJson({ operations: 'roto' }))
		);
		expect(outcome).toMatchObject({ kind: 'rejected', reason: 'invalid' });
		expect(counts()).toEqual(before);
	});

	it('[BE-FR-102/CA6] exige un motivo y devuelve la vista previa con lo que el administrador había escrito', async () => {
		const documento = await previewDocument(fileJson());
		const before = counts();
		const outcome = confirmImport(
			composition(),
			ctx.adminId,
			confirmForm(documento, { motivo: '  ', 'op.a.tope': '700000' })
		);
		expect(outcome.kind).toBe('preview');
		if (outcome.kind === 'preview') {
			expect(outcome.formError).toBe('reason');
			expect(outcome.view.plan.operations[0]?.effective.maxCostMicro).toBe(700_000);
		}
		expect(counts()).toEqual(before);
	});

	it('una segunda confirmación informa de que no hay nada que añadir', async () => {
		const documento = await previewDocument(fileJson());
		const fields = { 'op.a.modelo': 'modelo/uno', 'op.a.tope': '500000' };
		const before = counts();
		expect(confirmImport(composition(), ctx.adminId, confirmForm(documento, fields)).kind).toBe(
			'done'
		);
		const again = confirmImport(composition(), ctx.adminId, confirmForm(documento, fields));
		expect(again).toMatchObject({ kind: 'preview', formError: 'nothing_to_add' });
		expect(counts().operations).toBe(before.operations + 1);
	});

	it('[BE-FR-104/CA2] registra la confirmación y los rechazos con códigos y recuentos, sin contenido', async () => {
		const documento = await previewDocument(fileJson());
		confirmImport(
			composition(),
			ctx.adminId,
			confirmForm(documento, { 'op.a.modelo': 'no/existe', 'op.a.tope': '1' })
		);
		confirmImport(
			composition(),
			ctx.adminId,
			confirmForm(documento, { 'op.a.modelo': 'modelo/uno', 'op.a.tope': '999999999999' })
		);
		confirmImport(
			composition(),
			ctx.adminId,
			confirmForm(documento, { 'op.a.modelo': 'modelo/uno', 'op.a.tope': '500000' })
		);
		expect(eventsNamed(ctx.logger, 'apps.import.rejected').map((event) => event.fields)).toEqual([
			{ reason: 'model_unknown' },
			{ reason: 'ceiling' }
		]);
		expect(eventsNamed(ctx.logger, 'apps.import.confirmed').map((event) => event.fields)).toEqual([
			{ appSlug: 'mi-app', created: true, added: 1 }
		]);
		const everything = JSON.stringify(ctx.logger.events);
		expect(everything).not.toContain('Operación a');
		expect(everything).not.toContain('Mi app');
	});
});
