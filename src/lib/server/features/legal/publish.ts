// Publicación de una versión legal (BE-FR-70, BE-FR-26; T314). La versión es inmutable: no se edita, y su par (documento, versión) es
// único. El contenido se guarda en Markdown con su hash SHA-256. Una versión que exige reaceptación bloquea IA y sincronización (lo
// aplican las lecturas de pendientes); una informativa solo se avisa. La auditoría va en la misma transacción.
import { createHash } from 'node:crypto';
import type { Clock } from '$lib/server/adapters/clock/clock';
import type { Db } from '$lib/server/db/client';
import { immediateTransaction } from '$lib/server/db/tx';
import { recordEntry, type AuditDeps } from '$lib/server/features/audit';
import type { Logger } from '$lib/server/logging/logger';
import { AppError } from '$lib/server/shared/errors';
import type { IdGenerator } from '$lib/server/shared/ids';
import { requireReason } from '$lib/server/shared/reason';
import { toEpochMs } from '$lib/shared/time';
import {
	documentIdOf,
	insertDocument,
	insertTranslation,
	readTranslation,
	type LegalDocumentName
} from './repository';
import { LEGAL_DOCUMENTS } from './schema';

export interface PublishDeps {
	readonly db: Db;
	readonly logger: Logger;
	readonly clock: Clock;
	readonly ids: IdGenerator;
	readonly audit: AuditDeps;
}

const VERSION = /^\d{4}-\d{2}-\d{2}$/;
const MAX_CONTENT = 200_000;

export interface PublishInput {
	readonly adminId: string;
	readonly document: LegalDocumentName;
	readonly version: string;
	readonly content: string;
	readonly requiresReacceptance: boolean;
}

export function publishVersion(
	deps: PublishDeps,
	input: PublishInput
): { id: string; auditId: string } {
	if (!LEGAL_DOCUMENTS.some((document) => document === input.document)) {
		throw new AppError('VALIDATION_ERROR', { field: 'document' });
	}
	if (!VERSION.test(input.version)) throw new AppError('VALIDATION_ERROR', { field: 'version' });
	const content = input.content.trim();
	if (content === '' || content.length > MAX_CONTENT)
		throw new AppError('VALIDATION_ERROR', { field: 'content' });

	return immediateTransaction(deps.db, (tx) => {
		const id = deps.ids('ldoc');
		const now = toEpochMs(deps.clock.now());
		try {
			insertDocument(
				tx,
				{
					id,
					document: input.document,
					version: input.version,
					content,
					contentHash: createHash('sha256').update(content, 'utf8').digest('hex'),
					requiresReacceptance: input.requiresReacceptance,
					publishedAt: now,
					createdBy: input.adminId,
					createdAt: now
				},
				{ ignoreExisting: false }
			);
		} catch {
			// Única por documento y versión: una segunda publicación de la misma versión no sustituye a la primera.
			throw new AppError('VALIDATION_ERROR', { field: 'version' });
		}
		const auditId = recordEntry(
			tx,
			{
				adminId: input.adminId,
				action: 'legal.document.publish',
				entity: 'legal_document',
				entityId: `${input.document}:${input.version}`,
				before: null,
				after: { requiresReacceptance: input.requiresReacceptance },
				reason: null
			},
			deps.audit
		);
		deps.logger.emit('legal.document.published', {
			requiresReacceptance: input.requiresReacceptance
		});
		return { id, auditId };
	});
}

export interface PublishTranslationInput {
	readonly adminId: string;
	readonly document: LegalDocumentName;
	readonly version: string;
	readonly content: string;
	readonly reason: string;
}

/**
 * Publica el inglés de una versión ya publicada (ID-FR-022). No crea versión, no pide volver a aceptar ni avisa por correo
 * (ID-FR-023); queda auditado con su motivo. Publicar otra vez corrige: el texto anterior se conserva.
 */
export function publishTranslation(
	deps: PublishDeps,
	input: PublishTranslationInput
): { id: string; auditId: string } {
	const reason = requireReason(input.reason);
	const content = input.content.trim();
	if (content === '' || content.length > MAX_CONTENT)
		throw new AppError('VALIDATION_ERROR', { field: 'content' });

	return immediateTransaction(deps.db, (tx) => {
		const documentId = documentIdOf(tx, input.document, input.version);
		if (documentId === undefined) throw new AppError('VALIDATION_ERROR', { field: 'version' });
		const id = deps.ids('ltrn');
		const contentHash = createHash('sha256').update(content, 'utf8').digest('hex');
		insertTranslation(tx, {
			id,
			legalDocumentId: documentId,
			locale: 'en',
			content,
			contentHash,
			createdBy: input.adminId,
			createdAt: toEpochMs(deps.clock.now())
		});
		const auditId = recordEntry(
			tx,
			{
				adminId: input.adminId,
				action: 'legal.translation.publish',
				entity: 'legal_document',
				entityId: `${input.document}:${input.version}:en`,
				before: null,
				after: { contentHash },
				reason
			},
			deps.audit
		);
		deps.logger.emit('legal.translation.published', {});
		return { id, auditId };
	});
}

/** ¿Tiene inglés publicado la versión? Para la tabla de la administración. */
export function hasTranslation(
	deps: Pick<PublishDeps, 'db'>,
	document: LegalDocumentName,
	version: string
): boolean {
	const documentId = documentIdOf(deps.db, document, version);
	return documentId !== undefined && readTranslation(deps.db, documentId) !== undefined;
}
