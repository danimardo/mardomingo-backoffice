// Acceso a `legal_documents` y `terms_acceptances`. Solo toca tablas de `legal`.
import { and, desc, eq, isNotNull, lte, sql } from 'drizzle-orm';
import type { Db } from '$lib/server/db/client';
import type { Tx } from '$lib/server/db/tx';
import type { EpochMs } from '$lib/shared/time';
import {
	legalDocuments,
	legalTranslations,
	termsAcceptances,
	LEGAL_DOCUMENTS,
	type ACCEPTABLE_DOCUMENTS
} from './schema';

export type AcceptableDocument = (typeof ACCEPTABLE_DOCUMENTS)[number];

/** Documentos con versión publicada en `legal_documents` (la declaración de edad no lo es). */
export type LegalDocumentName = (typeof LEGAL_DOCUMENTS)[number];

export interface CurrentVersion {
	readonly version: string;
	readonly requiresReacceptance: boolean;
}

/** Versión vigente de un documento: la de mayor `published_at` ≤ ahora (data-model 2.4). */
export function readCurrentVersion(
	db: Db,
	document: LegalDocumentName,
	now: EpochMs
): CurrentVersion | undefined {
	const row = db
		.select({
			version: legalDocuments.version,
			requiresReacceptance: legalDocuments.requiresReacceptance
		})
		.from(legalDocuments)
		.where(and(eq(legalDocuments.document, document), lte(legalDocuments.publishedAt, now)))
		.orderBy(desc(legalDocuments.publishedAt))
		.limit(1)
		.get();
	return row;
}

export function insertDocument(
	tx: Tx,
	row: typeof legalDocuments.$inferInsert,
	options: { readonly ignoreExisting: boolean }
): void {
	const insert = tx.insert(legalDocuments).values(row);
	if (options.ignoreExisting) insert.onConflictDoNothing().run();
	else insert.run();
}

/** ¿Se ha publicado alguna versión del documento desde la administración? Las de sistema tienen `created_by` nulo. */
export function hasPublishedByAdmin(tx: Tx, document: LegalDocumentName): boolean {
	return (
		tx
			.select({ id: legalDocuments.id })
			.from(legalDocuments)
			.where(and(eq(legalDocuments.document, document), isNotNull(legalDocuments.createdBy)))
			.limit(1)
			.get() !== undefined
	);
}

/** Aceptaciones de la cuenta, de la más antigua a la más reciente (BE-FR-08). */
export function acceptancesOfUser(db: Db | Tx, userId: string) {
	return db
		.select()
		.from(termsAcceptances)
		.where(eq(termsAcceptances.userId, userId))
		.orderBy(termsAcceptances.acceptedAt, termsAcceptances.id)
		.all();
}

export function insertAcceptance(tx: Tx, row: typeof termsAcceptances.$inferInsert): void {
	tx.insert(termsAcceptances).values(row).onConflictDoNothing().run();
}

/** ¿La renuncia es una aceptación de desistimiento de esta cuenta? Sin ella, la compra no se puede registrar (BE-FR-26). */
export function isOwnWithdrawalWaiver(db: Db | Tx, userId: string, acceptanceId: string): boolean {
	return (
		db
			.select({ id: termsAcceptances.id })
			.from(termsAcceptances)
			.where(
				and(
					eq(termsAcceptances.id, acceptanceId),
					eq(termsAcceptances.userId, userId),
					eq(termsAcceptances.document, 'withdrawal_waiver')
				)
			)
			.get() !== undefined
	);
}

export interface PublishedDocument {
	readonly id: string;
	readonly document: LegalDocumentName;
	readonly version: string;
	readonly content: string;
	readonly publishedAt: EpochMs;
}

/** Versión vigente de un documento con su texto, para mostrarlo en las páginas públicas (BE-FR-60). */
export function readCurrentDocument(
	db: Db,
	document: LegalDocumentName,
	now: EpochMs
): PublishedDocument | undefined {
	return db
		.select({
			id: legalDocuments.id,
			document: legalDocuments.document,
			version: legalDocuments.version,
			content: legalDocuments.content,
			publishedAt: legalDocuments.publishedAt
		})
		.from(legalDocuments)
		.where(and(eq(legalDocuments.document, document), lte(legalDocuments.publishedAt, now)))
		.orderBy(desc(legalDocuments.publishedAt))
		.limit(1)
		.get();
}

/** Texto en inglés vigente de una versión: la última traducción publicada, o `undefined`. */
export function readTranslation(db: Db | Tx, legalDocumentId: string): string | undefined {
	return db
		.select({ content: legalTranslations.content })
		.from(legalTranslations)
		.where(
			and(
				eq(legalTranslations.legalDocumentId, legalDocumentId),
				eq(legalTranslations.locale, 'en')
			)
		)
		.orderBy(desc(legalTranslations.createdAt), desc(sql`rowid`))
		.limit(1)
		.get()?.content;
}

/** Id de una versión publicada de un documento, o `undefined`. */
export function documentIdOf(
	db: Db | Tx,
	document: LegalDocumentName,
	version: string
): string | undefined {
	return db
		.select({ id: legalDocuments.id })
		.from(legalDocuments)
		.where(and(eq(legalDocuments.document, document), eq(legalDocuments.version, version)))
		.get()?.id;
}

export function insertTranslation(tx: Tx, row: typeof legalTranslations.$inferInsert): void {
	tx.insert(legalTranslations).values(row).run();
}
