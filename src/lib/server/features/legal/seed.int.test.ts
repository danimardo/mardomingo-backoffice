// Versión de sistema de la renuncia contra SQLite real (BE-FR-26, BE-FR-70): su texto es el de la casilla de compra, sustituye
// a la anterior sin tocarla y nunca desplaza a una publicada desde la administración.
import { eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { insertAdmin } from '../../../../../tests/builders/apps';
import { creditsFixture, type CreditsFixture } from '../../../../../tests/builders/credits';
import * as m from '$lib/paraglide/messages.js';
import { immediateTransaction } from '$lib/server/db/tx';
import { toEpochMs } from '$lib/shared/time';
import { readCurrentVersion } from './repository';
import { legalDocuments } from './schema';
import { PROVISIONAL_TEXTS, seedLegalDocuments, WAIVER_VERSION } from './seed';

let f: CreditsFixture;

beforeEach(() => {
	f = creditsFixture(Date.now() + 60_000);
	f.db.delete(legalDocuments).run();
});

afterEach(() => {
	f.close();
});

function insertOld(createdBy: string | null, version: string): void {
	f.db
		.insert(legalDocuments)
		.values({
			id: `ldoc_${version}`,
			document: 'withdrawal_waiver',
			version,
			content: 'Texto anterior',
			contentHash: 'h',
			publishedAt: toEpochMs(f.clock.now() - 1000),
			createdBy
		})
		.run();
}

function seed(): void {
	immediateTransaction(f.db, (tx) => {
		seedLegalDocuments(tx, () => f.deps.ids('ldoc'), toEpochMs(f.clock.now()));
	});
}

const waivers = () =>
	f.db
		.select({ version: legalDocuments.version, content: legalDocuments.content })
		.from(legalDocuments)
		.where(eq(legalDocuments.document, 'withdrawal_waiver'))
		.orderBy(legalDocuments.version)
		.all();

const current = () =>
	readCurrentVersion(f.db, 'withdrawal_waiver', toEpochMs(f.clock.now()))?.version;

describe('renuncia de sistema (BE-FR-26)', () => {
	it('su texto es el de la casilla de compra', () => {
		expect(PROVISIONAL_TEXTS.withdrawal_waiver).toContain(
			m.payments_waiver_label({}, { locale: 'es' })
		);
	});

	it('en una base con la versión anterior pasa a ser la vigente y conserva la otra', () => {
		insertOld(null, '2026-10-11');

		seed();
		seed();

		expect(current()).toBe(WAIVER_VERSION);
		expect(waivers().map((row) => row.version)).toEqual(['2026-10-11', WAIVER_VERSION]);
		expect(waivers()[0]?.content).toBe('Texto anterior');
	});

	it('no desplaza una renuncia publicada desde la administración', () => {
		insertOld(insertAdmin(f.db), '2026-11-01');

		seed();

		expect(current()).toBe('2026-11-01');
		expect(waivers()).toHaveLength(1);
	});
});
