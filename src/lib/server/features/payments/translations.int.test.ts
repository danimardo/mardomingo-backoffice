// Nombre de los paquetes por idioma (spec 007, ID-FR-021): solo cambia `translations`, queda auditado y la venta lo resuelve con
// la reserva inglés y después español.
import { eq, sql } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { insertAdmin } from '../../../../../tests/builders/apps';
import { creditsFixture, type CreditsFixture } from '../../../../../tests/builders/credits';
import { eventsNamed } from '../../../../../tests/builders/fake-logger';
import { adminAudit } from '../audit/schema';
import { packs } from './schema';
import { seedPayments } from './seed';
import { packTranslationsOf, updatePackTranslations, readPackTranslations } from './translations';

let f: CreditsFixture;
let adminId: string;
let packId: string;

beforeEach(() => {
	f = creditsFixture(Date.UTC(2026, 11, 24, 9, 0, 0));
	adminId = insertAdmin(f.db);
	f.db.transaction((tx) => {
		seedPayments(tx, f.clock.now());
	});
	const pack = f.db.select().from(packs).limit(1).get();
	if (pack === undefined) throw new Error('faltan paquetes');
	packId = pack.id;
});

afterEach(() => {
	f.close();
});

function translate(translations: unknown, id = packId): string {
	return updatePackTranslations(
		{ db: f.db, logger: f.logger, clock: f.clock, ids: f.deps.ids },
		{ actorId: adminId, id, translations, reason: 'Traducción' }
	);
}

describe('traducciones de paquetes (ID-FR-021)', () => {
	it('se guardan y auditan sin tocar el precio ni la bonificación', () => {
		const before = f.db.select().from(packs).where(eq(packs.id, packId)).get();

		const auditId = translate({ en: { name: 'Starter' } });

		expect(packTranslationsOf(f).get(packId)).toEqual({ en: { name: 'Starter' } });
		expect(f.db.select().from(packs).where(eq(packs.id, packId)).get()).toMatchObject({
			name: before?.name,
			priceEurCents: before?.priceEurCents,
			bonusPpm: before?.bonusPpm
		});
		expect(f.db.select().from(adminAudit).where(eq(adminAudit.id, auditId)).get()).toMatchObject({
			action: 'payments.pack.translate'
		});
	});

	it('rechaza claves desconocidas y paquetes inexistentes', () => {
		expect(() => translate({ en: { price: '1' } })).toThrow(
			expect.objectContaining({ code: 'VALIDATION_ERROR' })
		);
		expect(() => translate({}, 'pack_no_existe')).toThrow(
			expect.objectContaining({ code: 'NOT_FOUND' })
		);
	});

	it('una columna que no encaja se registra y se usa el español', () => {
		f.db.run(sql`UPDATE packs SET translations = '[]' WHERE id = ${packId}`);

		expect(packTranslationsOf(f).get(packId)).toEqual({});
		expect(eventsNamed(f.logger, 'payments.translations.corrupt').length).toBeGreaterThan(0);
		expect(readPackTranslations({ en: { name: 'x' } }, f.logger)).toEqual({ en: { name: 'x' } });
	});
});
