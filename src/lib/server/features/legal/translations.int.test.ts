// Legales en inglés contra SQLite real (spec 007, ID-FR-022 e ID-FR-023): publicar el inglés no crea versión ni pide reaceptar,
// se enseña fuera del español, y la aceptación recuerda el idioma mostrado (BE-FR-124).
import { eq, sql } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { insertAdmin } from '../../../../../tests/builders/apps';
import { creditsFixture, type CreditsFixture } from '../../../../../tests/builders/credits';
import {
	createFakeLogger,
	eventsNamed,
	type FakeLogger
} from '../../../../../tests/builders/fake-logger';
import { toEpochMs } from '$lib/shared/time';
import { adminAudit } from '../audit/schema';
import { acceptDocuments } from './accept-documents';
import { exportAcceptances } from './export';
import { pendingAcceptancesOf } from './pending';
import { hasTranslation, publishTranslation, publishVersion, type PublishDeps } from './publish';
import { legalTranslations, termsAcceptances } from './schema';
import { currentDocument, recordWithdrawalWaiver } from './service';

let f: CreditsFixture;
let adminId: string;
let deps: PublishDeps;
let logger: FakeLogger;

const VERSION = '2027-01-15';

beforeEach(() => {
	f = creditsFixture(Date.now() + 60_000);
	adminId = insertAdmin(f.db);
	logger = createFakeLogger();
	deps = {
		db: f.db,
		logger,
		clock: f.clock,
		ids: f.deps.ids,
		audit: { clock: f.clock, ids: f.deps.ids, logger }
	};
	for (const document of ['terms', 'withdrawal_waiver'] as const) {
		publishVersion(deps, {
			adminId,
			document,
			version: VERSION,
			content: 'Texto en español',
			requiresReacceptance: true
		});
	}
});

afterEach(() => {
	f.close();
});

const now = () => toEpochMs(f.clock.now());

function publishEnglish(document: 'terms' | 'withdrawal_waiver' = 'terms', content = 'English') {
	return publishTranslation(deps, {
		adminId,
		document,
		version: VERSION,
		content,
		reason: 'Primera traducción'
	});
}

function accept(shownIn?: 'es' | 'de') {
	acceptDocuments(deps, {
		userId: adminId,
		appId: null,
		ip: null,
		now: now(),
		accepted: [{ document: 'terms', version: VERSION }],
		shownIn
	});
	return exportAcceptances(deps, adminId)[0]?.locale;
}

describe('publicar el inglés (ID-FR-022)', () => {
	it('queda auditado, no crea versión ni pide volver a aceptar', () => {
		accept('es');
		const before = pendingAcceptancesOf(f.db, adminId, now());

		const { auditId } = publishEnglish();

		expect(pendingAcceptancesOf(f.db, adminId, now())).toEqual(before);
		expect(hasTranslation(deps, 'terms', VERSION)).toBe(true);
		expect(hasTranslation(deps, 'privacy', VERSION)).toBe(false);
		expect(f.db.select().from(adminAudit).where(eq(adminAudit.id, auditId)).get()).toMatchObject({
			action: 'legal.translation.publish',
			reason: 'Primera traducción'
		});
		expect(eventsNamed(logger, 'legal.translation.published')).toHaveLength(1);
	});

	it('fuera del español se enseña el inglés, la última publicación; sin él, el español', () => {
		expect(currentDocument(deps, now(), 'terms', 'fr')).toMatchObject({ contentLang: 'es' });

		publishEnglish('terms', 'First');
		publishEnglish('terms', 'Second');

		const english = currentDocument(deps, now(), 'terms', 'fr');
		expect(english).toMatchObject({ version: VERSION, contentLang: 'en' });
		expect(english?.contentHtml).toContain('Second');
		expect(currentDocument(deps, now(), 'terms')?.contentHtml).toContain('Texto en español');
	});

	it('rechaza una versión inexistente, un texto vacío y la falta de motivo', () => {
		const base = { adminId, document: 'terms' as const, version: VERSION, content: 'x' };
		for (const input of [
			{ ...base, version: '1999-01-01', reason: 'r' },
			{ ...base, content: '  ', reason: 'r' },
			{ ...base, reason: ' ' }
		]) {
			expect(() => publishTranslation(deps, input)).toThrow(
				expect.objectContaining({ code: 'VALIDATION_ERROR' })
			);
		}
	});

	it('una traducción publicada no se puede cambiar ni borrar', () => {
		publishEnglish();
		expect(() => f.db.run(sql`UPDATE ${legalTranslations} SET content = 'x'`)).toThrow();
		expect(() => f.db.delete(legalTranslations).run()).toThrow();
	});
});

describe('idioma registrado en la aceptación (ID-FR-023, BE-FR-124)', () => {
	it('sin inglés publicado se vio el español, aunque la pantalla esté en otro idioma', () => {
		expect(accept('de')).toBe('es');
	});

	it('con inglés publicado, una pantalla en otro idioma registra el inglés', () => {
		publishEnglish();
		expect(accept('de')).toBe('en');
	});

	it('sin pantalla (la API) no se registra idioma', () => {
		publishEnglish();
		expect(accept()).toBeNull();
	});

	it('la renuncia al desistimiento de una compra también lo registra', () => {
		publishEnglish('withdrawal_waiver');
		const id = recordWithdrawalWaiver(deps, {
			userId: adminId,
			appId: null,
			ip: null,
			now: now(),
			version: VERSION,
			shownIn: 'de'
		});

		expect(
			f.db.select().from(termsAcceptances).where(eq(termsAcceptances.id, id)).get()?.locale
		).toBe('en');
	});
});
