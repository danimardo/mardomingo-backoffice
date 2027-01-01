// Edición de parámetros seguros de una operación contra SQLite real (W41; BE-FR-77; T311): un cambio válido se aplica y queda
// auditado con antes y después; un valor fuera de rango no toca la operación ni la auditoría; el estado de activación no cambia.
import { eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { creditsFixture, type CreditsFixture } from '../../../../../tests/builders/credits';
import { SEEDED_APP_ID } from '../../../../../tests/setup/integration.global-setup';
import {
	addOperation,
	appsTestContext,
	chatOperation,
	type AppsTestContext
} from '../../../../../tests/builders/apps';
import { adminAudit } from '../audit/schema';
import type { ActivationCheck } from './activation';
import { appOperations } from './schema';
import {
	updateOperationMargin,
	updateOperationModel,
	updateOperationReasoning,
	updateOperationSettings
} from './operation-settings';
import { operationsInGroup } from './admin-apps';

let f: CreditsFixture;
let adminId: string;
let operationId: string;

beforeEach(() => {
	f = creditsFixture(Date.UTC(2026, 9, 17, 9, 0, 0));
	adminId = f.addUser('usr_admin_ajustes');
	operationId = addOperation(
		appsTestContext(f.db, 94),
		SEEDED_APP_ID,
		chatOperation('op_ajustes_prueba')
	);
});

afterEach(() => {
	f.close();
});

function deps() {
	return { db: f.db, logger: f.logger, clock: f.clock, ids: f.deps.ids };
}

function row() {
	return f.db.select().from(appOperations).where(eq(appOperations.id, operationId)).get();
}

const valid = {
	timeoutMs: 45_000,
	maxOutputTokens: 2000,
	temperatureMilli: 500,
	maxCostMicro: 900_000
};

describe('ajustes de operación (T311)', () => {
	it('un cambio válido se aplica y queda auditado con antes y después', () => {
		updateOperationSettings(deps(), {
			actorId: adminId,
			operationId,
			settings: valid,
			reason: 'ajuste de tiempo'
		});

		expect(row()).toMatchObject({
			timeoutMs: 45_000,
			temperatureMilli: 500,
			active: row()?.active
		});
		expect(
			f.db.select().from(adminAudit).where(eq(adminAudit.action, 'apps.operation.settings')).all()
		).toEqual([expect.objectContaining({ entityId: operationId, reason: 'ajuste de tiempo' })]);
	});

	it('un valor fuera de rango no cambia la operación ni audita', () => {
		const before = row();

		expect(() => {
			updateOperationSettings(deps(), {
				actorId: adminId,
				operationId,
				settings: { ...valid, timeoutMs: 5 },
				reason: 'prueba'
			});
		}).toThrow(expect.objectContaining({ code: 'VALIDATION_ERROR' }));

		expect(row()).toEqual(before);
		expect(
			f.db.select().from(adminAudit).where(eq(adminAudit.action, 'apps.operation.settings')).all()
		).toEqual([]);
	});

	it('no admite campos fuera de los parámetros seguros (p. ej. el modelo)', () => {
		expect(() => {
			updateOperationSettings(deps(), {
				actorId: adminId,
				operationId,
				settings: { ...valid, model: 'otro/modelo' },
				reason: 'prueba'
			});
		}).toThrow(expect.objectContaining({ code: 'VALIDATION_ERROR' }));
	});

	it('aplicar al grupo cambia cada operación del grupo y no toca las de otro grupo', () => {
		const ctx: AppsTestContext = { deps: deps(), logger: f.logger, adminId };
		const hermana = addOperation(
			ctx,
			SEEDED_APP_ID,
			chatOperation('op_ajustes_hermana', { groupLabel: 'redaccion', timeoutMs: 20_000 })
		);
		const otra = addOperation(
			ctx,
			SEEDED_APP_ID,
			chatOperation('op_ajustes_otra', { groupLabel: 'otro', timeoutMs: 30_000 })
		);
		f.db
			.update(appOperations)
			.set({ groupLabel: 'redaccion', timeoutMs: 20_000 })
			.where(eq(appOperations.id, operationId))
			.run();

		const miembros = operationsInGroup({ db: f.db }, SEEDED_APP_ID, 'redaccion').map((m) => m.id);
		expect(miembros.sort()).toEqual([operationId, hermana].sort());

		for (const id of miembros) {
			updateOperationSettings(deps(), {
				actorId: adminId,
				operationId: id,
				settings: valid,
				reason: 'grupo'
			});
		}

		for (const id of miembros) {
			expect(
				f.db.select().from(appOperations).where(eq(appOperations.id, id)).get()?.timeoutMs
			).toBe(45_000);
		}
		expect(
			f.db.select().from(appOperations).where(eq(appOperations.id, otra)).get()?.timeoutMs
		).toBe(30_000);
	});
});

describe('margen de operación (BE-FR-77)', () => {
	const change = (marginPpm: number | null) =>
		updateOperationMargin(deps(), {
			actorId: adminId,
			operationId,
			marginPpm,
			reason: 'precio de la voz'
		});

	it('[BE-FR-77] guarda el margen propio, audita y permite volver al global', () => {
		change(1_500_000);
		expect(row()?.marginOverridePpm).toBe(1_500_000);

		change(null);
		expect(row()?.marginOverridePpm).toBeNull();
		expect(
			f.db.select().from(adminAudit).where(eq(adminAudit.action, 'apps.operation.margin')).all()
		).toHaveLength(2);
	});

	it.each([999_999, 10_000_001, Number.NaN])('[BE-FR-77] rechaza %s sin cambiar nada', (value) => {
		const before = row();

		expect(() => change(value)).toThrow(expect.objectContaining({ code: 'VALIDATION_ERROR' }));
		expect(row()).toEqual(before);
	});
});

describe('esfuerzo de razonamiento de la operación (BE-FR-77)', () => {
	const change = (effort: string | null) =>
		updateOperationReasoning(deps(), {
			actorId: adminId,
			operationId,
			effort,
			reason: 'traducción equilibrada'
		});

	it('[BE-FR-77] guarda el ajuste, audita y permite dejar de enviarlo', () => {
		change('high');
		expect(row()?.reasoningEffort).toBe('high');

		change(null);
		expect(row()?.reasoningEffort).toBeNull();
		expect(
			f.db.select().from(adminAudit).where(eq(adminAudit.action, 'apps.operation.reasoning')).all()
		).toHaveLength(2);
	});

	it.each(['none', 'minimal', 'medium', 'xhigh', 'max'])('[BE-FR-77] admite «%s»', (value) => {
		change(value);
		expect(row()?.reasoningEffort).toBe(value);
	});

	it.each(['auto', 'HIGH', ''])('[BE-FR-77] rechaza «%s» sin cambiar nada', (value) => {
		const before = row();

		expect(() => change(value)).toThrow(expect.objectContaining({ code: 'VALIDATION_ERROR' }));
		expect(row()).toEqual(before);
	});
});

describe('modelo de la operación (BE-FR-77, BE-FR-61)', () => {
	const change = (
		model: string,
		options: { id?: string; check?: ActivationCheck; reason?: string } = {}
	) =>
		updateOperationModel(deps(), {
			actorId: adminId,
			operationId: options.id ?? operationId,
			model,
			check: options.check ?? { ok: true },
			reason: options.reason ?? 'modelo más barato'
		});
	const audits = () =>
		f.db.select().from(adminAudit).where(eq(adminAudit.action, 'apps.operation.model')).all();

	it('[BE-FR-77/CA1] cambia solo el modelo, sin desactivar la operación, y audita el antes y el después', () => {
		const before = row();

		change('google/gemini-3.8-flash');

		expect(row()).toEqual({
			...before,
			model: 'google/gemini-3.8-flash',
			updatedAt: row()?.updatedAt
		});
		expect(row()?.active).toBe(true);
		expect(audits()).toEqual([
			expect.objectContaining({
				entityId: operationId,
				reason: 'modelo más barato',
				before: { modelo: 'modelo-a' },
				after: { modelo: 'google/gemini-3.8-flash' }
			})
		]);
	});

	it('[BE-FR-77] en voz guarda el nombre de Google, sin el prefijo de OpenRouter', () => {
		const id = addOperation(
			{ deps: deps(), logger: f.logger, adminId },
			SEEDED_APP_ID,
			chatOperation('op_modelo_voz', {
				kind: 'speech',
				model: 'google/gemini-3.8-flash-tts',
				maxOutputTokens: null,
				speechConfig: {
					provider: 'gemini',
					maxSpeakers: 2,
					maxTurnsPerRequest: 12,
					maxCharsPerRequest: 2_500,
					supportsSpeed: false,
					sampleRate: 24_000,
					languages: ['es']
				}
			})
		);

		change('google/gemini-3.8-flash-lite-tts', { id });

		expect(f.db.select().from(appOperations).where(eq(appOperations.id, id)).get()?.model).toBe(
			'gemini-3.8-flash-lite-tts'
		);
	});

	it.each<[string, string, ActivationCheck, string]>([
		['vacío', ' ', { ok: true }, 'model_required'],
		['de fuera del catálogo', 'x/otro', { ok: false, reason: 'model_unknown' }, 'model_unknown'],
		['sin precio', 'x/otro', { ok: false, reason: 'no_price' }, 'no_price']
	])(
		'[BE-FR-77/CA2] rechaza un modelo %s sin cambiar nada ni auditar',
		(_, model, check, reason) => {
			const before = row();

			expect(() => change(model, { check })).toThrow(
				expect.objectContaining({ code: 'VALIDATION_ERROR', details: { field: 'model', reason } })
			);
			expect(row()).toEqual(before);
			expect(audits()).toEqual([]);
		}
	);

	it('[BE-FR-55] exige motivo y que la operación exista', () => {
		expect(() => change('x/otro', { reason: '  ' })).toThrow(
			expect.objectContaining({ code: 'VALIDATION_ERROR' })
		);
		expect(() => change('x/otro', { id: 'aop_no_existe' })).toThrow(
			expect.objectContaining({ code: 'NOT_FOUND' })
		);
		expect(row()?.model).toBe('modelo-a');
	});
});
