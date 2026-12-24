// Contenido de `apps` por idioma contra SQLite real (spec 007, ID-FR-021 y ID-FR-005): se guarda validado, queda auditado y las
// lecturas lo resuelven con la reserva inglés y después español. Una columna que no encaja se registra y se usa el español.
import { eq, sql } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { appsTestContext, type AppsTestContext } from '../../../../../tests/builders/apps';
import { creditsFixture, type CreditsFixture } from '../../../../../tests/builders/credits';
import { eventsNamed } from '../../../../../tests/builders/fake-logger';
import { SEEDED_APP_ID } from '../../../../../tests/setup/integration.global-setup';
import { guardAccess } from '../protections/service';
import { adminAudit } from '../audit/schema';
import { createAnnouncement } from './announcements-admin';
import { announcementsForPanel } from './panel-announcements';
import { landingRowBySlug } from './landings';
import { appPageOf } from './presenters';
import { activeAppsForPanel, appNamesOf, postVerifyTextOf } from './service';
import {
	announcementTranslationsOf,
	appTranslationsOf,
	updateAnnouncementTranslations,
	updateAppTranslations,
	updateOperationTranslations,
	operationTranslationsOf
} from './translations';
import { appOperations, apps } from './schema';

let f: CreditsFixture;
let ctx: AppsTestContext;
let adminId: string;

beforeEach(() => {
	f = creditsFixture(Date.UTC(2026, 11, 24, 9, 0, 0));
	ctx = appsTestContext(f.db, 9);
	adminId = ctx.adminId;
});

afterEach(() => {
	f.close();
});

function translateApp(translations: unknown): string {
	return updateAppTranslations(ctx.deps, {
		actorId: adminId,
		id: SEEDED_APP_ID,
		translations,
		reason: 'Traducción'
	});
}

describe('traducciones de una app (ID-FR-021)', () => {
	it('se guardan, quedan auditadas y se resuelven con la reserva inglés y después español', () => {
		const auditId = translateApp({ en: { name: 'Secretary AI' } });

		expect(appTranslationsOf(ctx.deps, SEEDED_APP_ID)).toEqual({ en: { name: 'Secretary AI' } });
		expect(f.db.select().from(adminAudit).where(eq(adminAudit.id, auditId)).get()).toMatchObject({
			action: 'apps.app.translate',
			reason: 'Traducción'
		});
		expect(appNamesOf(ctx.deps, [SEEDED_APP_ID], 'de').get(SEEDED_APP_ID)).toBe('Secretary AI');
		expect(appNamesOf(ctx.deps, [SEEDED_APP_ID], 'es').get(SEEDED_APP_ID)).toBe('Secretario AI');
		const [panel] = activeAppsForPanel(ctx.deps, 'de');
		expect(panel).toMatchObject({ name: 'Secretary AI', nameLang: 'en', descriptionLang: 'es' });
		expect(activeAppsForPanel(ctx.deps)[0]).not.toHaveProperty('nameLang');

		const row = landingRowBySlug(f.db, ctx.deps.logger, 'secretario');
		if (row === undefined) throw new Error('falta la app sembrada');
		expect(appPageOf(row, 'soporte@mardomingo.com', 'en').app).toMatchObject({
			name: 'Secretary AI',
			descriptionLang: 'es'
		});
	});

	it('el texto posterior a la verificación solo se traduce si hay texto en español', () => {
		translateApp({ en: { postVerifyText: 'Next steps' } });
		expect(postVerifyTextOf(ctx.deps, SEEDED_APP_ID, 'en')?.postVerifyText).toBeNull();

		f.db
			.update(apps)
			.set({ postVerifyText: 'Pasos siguientes' })
			.where(eq(apps.id, SEEDED_APP_ID))
			.run();
		expect(postVerifyTextOf(ctx.deps, SEEDED_APP_ID, 'en')?.postVerifyText).toBe('Next steps');
		expect(postVerifyTextOf(ctx.deps, SEEDED_APP_ID, 'es')?.postVerifyText).toBe(
			'Pasos siguientes'
		);
	});

	it('no admite claves desconocidas, textos vacíos ni más largos que en español, y exige motivo', () => {
		for (const invalid of [
			{ es: { name: 'x' } },
			{ en: { otro: 'x' } },
			{ en: { name: '' } },
			{ en: { name: 'x'.repeat(101) } }
		]) {
			expect(() => translateApp(invalid)).toThrow(
				expect.objectContaining({ code: 'VALIDATION_ERROR' })
			);
		}
		expect(() =>
			updateAppTranslations(ctx.deps, {
				actorId: adminId,
				id: SEEDED_APP_ID,
				translations: {},
				reason: '  '
			})
		).toThrow(expect.objectContaining({ code: 'VALIDATION_ERROR' }));
		expect(() =>
			updateAppTranslations(ctx.deps, {
				actorId: adminId,
				id: 'app_no_existe',
				translations: {},
				reason: 'x'
			})
		).toThrow(expect.objectContaining({ code: 'NOT_FOUND' }));
	});

	it('una columna que no encaja se registra, se usa el español y el dato no se toca', () => {
		f.db.run(sql`UPDATE apps SET translations = '{"en":{"raro":1}}' WHERE id = ${SEEDED_APP_ID}`);

		expect(appNamesOf(ctx.deps, [SEEDED_APP_ID], 'en').get(SEEDED_APP_ID)).toBe('Secretario AI');
		expect(eventsNamed(ctx.logger, 'apps.config.corrupt')).toHaveLength(1);
	});

	it('el error de mantenimiento lleva las traducciones del mensaje de la app', () => {
		translateApp({ en: { maintenanceMessage: 'Back soon' } });
		f.db
			.update(apps)
			.set({ maintenanceActive: true, maintenanceMessage: 'Volvemos pronto' })
			.where(eq(apps.id, SEEDED_APP_ID))
			.run();

		expect(() => {
			guardAccess(
				{ apps: ctx.deps, logger: ctx.logger },
				{ endpoint: 'sync', appId: SEEDED_APP_ID, appVersion: '99.0.0' }
			);
		}).toThrow(
			expect.objectContaining({
				code: 'MAINTENANCE',
				details: {
					message: 'Volvemos pronto',
					translations: { en: { maintenanceMessage: 'Back soon' } }
				}
			})
		);
	});
});

describe('traducciones de operaciones y anuncios', () => {
	it('las de una operación se guardan aparte de sus parámetros', () => {
		const operation = f.db.select({ id: appOperations.id }).from(appOperations).limit(1).get();
		if (operation === undefined) throw new Error('faltan operaciones sembradas');

		updateOperationTranslations(ctx.deps, {
			actorId: adminId,
			id: operation.id,
			translations: { en: { name: 'Improve', groupLabel: 'Proofreader' } },
			reason: 'Traducción'
		});

		expect(operationTranslationsOf(ctx.deps, operation.id)).toEqual({
			en: { name: 'Improve', groupLabel: 'Proofreader' }
		});
	});

	it('un anuncio se ve en el idioma pedido, con la reserva marcada', () => {
		const deps = { ...ctx.deps, audit: { clock: f.clock, ids: ctx.deps.ids, logger: ctx.logger } };
		const { id } = createAnnouncement(deps, {
			adminId,
			announcement: {
				appId: SEEDED_APP_ID,
				level: 'info',
				message: 'Aviso',
				link: null,
				startsAt: f.clock.now(),
				endsAt: null,
				minVersion: null,
				maxVersion: null
			}
		});
		updateAnnouncementTranslations(deps, {
			actorId: adminId,
			id,
			translations: { en: { message: 'Notice' } },
			reason: 'Traducción'
		});

		expect(announcementTranslationsOf(ctx.deps).get(id)).toEqual({ en: { message: 'Notice' } });
		const [german] = announcementsForPanel(ctx.deps, [SEEDED_APP_ID], f.clock.now(), 'de');
		expect(german).toMatchObject({ message: 'Notice', messageLang: 'en', appNameLang: 'es' });
		const [spanish] = announcementsForPanel(ctx.deps, [SEEDED_APP_ID], f.clock.now());
		expect(spanish).toMatchObject({ message: 'Aviso', appName: 'Secretario AI' });
		expect(spanish).not.toHaveProperty('messageLang');
	});
});
