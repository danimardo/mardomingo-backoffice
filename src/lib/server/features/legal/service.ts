// Documentos legales vigentes y aceptaciones (BE-FR-01 CA2, BE-FR-69, BE-FR-70; FR-103). La aceptación solo vale si la
// versión que se acepta es la vigente en ese momento: si cambió mientras el usuario leía el formulario, se rechaza
// con LEGAL_VERSION_CHANGED y se le vuelven a mostrar los documentos.
import { AppError } from '$lib/server/shared/errors';
import { immediateTransaction, type Tx } from '$lib/server/db/tx';
import type { Db } from '$lib/server/db/client';
import type { Logger } from '$lib/server/logging/logger';
import type { IdGenerator } from '$lib/server/shared/ids';
import type { EpochMs } from '$lib/shared/time';
import type { Locale } from '$lib/shared/locale';
import { legalDocumentView, type LegalDocumentView } from './presenters';
import {
	readCurrentDocument,
	readCurrentVersion,
	readTranslation,
	documentIdOf,
	insertAcceptance,
	type AcceptableDocument,
	type CurrentVersion,
	type LegalDocumentName
} from './repository';

export interface LegalDeps {
	readonly db: Db;
	readonly logger: Logger;
	readonly ids: IdGenerator;
}

export interface AcceptanceInput {
	readonly document: AcceptableDocument;
	readonly version: string;
}

/** Versiones vigentes de los documentos que se aceptan en el registro (W08). */
export function currentVersions(
	deps: Pick<LegalDeps, 'db'>,
	now: EpochMs,
	documents: readonly LegalDocumentName[]
): Map<LegalDocumentName, CurrentVersion> {
	const result = new Map<LegalDocumentName, CurrentVersion>();
	for (const document of documents) {
		const current = readCurrentVersion(deps.db, document, now);
		if (current !== undefined) result.set(document, current);
	}
	return result;
}

/**
 * Versión vigente de un documento con su texto para mostrarla (W04–W07), o `undefined` si aún no hay ninguna. Fuera del español
 * se enseña el inglés publicado de esa versión y, si no lo hay, el español (ID-FR-022).
 */
export function currentDocument(
	deps: Pick<LegalDeps, 'db'>,
	now: EpochMs,
	document: LegalDocumentName,
	locale: Locale = 'es'
): LegalDocumentView | undefined {
	const published = readCurrentDocument(deps.db, document, now);
	if (published === undefined) return undefined;
	const english = locale === 'es' ? undefined : readTranslation(deps.db, published.id);
	return english === undefined
		? legalDocumentView(published, 'es')
		: legalDocumentView({ ...published, content: english }, 'en');
}

/**
 * Idioma del documento que vio quien acepta (ID-FR-023). `null` si no se sabe (la API) o no hay documento (la edad).
 */
function shownLocaleOf(
	db: Db | Tx,
	document: AcceptableDocument,
	version: string,
	shownIn: Locale | undefined
): 'es' | 'en' | null {
	if (shownIn === undefined || document === 'age_declaration') return null;
	if (shownIn === 'es') return 'es';
	const id = documentIdOf(db, document, version);
	return id !== undefined && readTranslation(db, id) !== undefined ? 'en' : 'es';
}

/**
 * Registra las aceptaciones dentro de la transacción del alta. Cada versión debe ser la vigente; si una no lo es,
 * se lanza LEGAL_VERSION_CHANGED y no se escribe nada (la transacción se revierte entera).
 */
export function recordAcceptances(
	tx: Tx,
	deps: LegalDeps,
	input: {
		readonly userId: string;
		readonly appId: string | null;
		readonly ip: string | null;
		readonly now: EpochMs;
		readonly accepted: readonly AcceptanceInput[];
		/** Idioma de la pantalla en la que se aceptó; sin él (la API) no se registra idioma. */
		readonly shownIn?: Locale | undefined;
	}
): number {
	for (const item of input.accepted) {
		// La declaración de edad no es un documento: su versión es el `min_age` vigente y la fija el llamador (BE-FR-69).
		if (item.document === 'age_declaration') continue;
		const current = readCurrentVersion(deps.db, item.document, input.now);
		if (current === undefined || current.version !== item.version) {
			deps.logger.emit('legal.acceptance.rejected', {
				reason: 'version_not_current',
				errorCode: 'LEGAL_VERSION_CHANGED'
			});
			throw new AppError('LEGAL_VERSION_CHANGED');
		}
	}
	for (const item of input.accepted) {
		insertAcceptance(tx, {
			id: deps.ids('tac'),
			userId: input.userId,
			document: item.document,
			version: item.version,
			acceptedAt: input.now,
			ip: input.ip,
			appId: input.appId,
			locale: shownLocaleOf(tx, item.document, item.version, input.shownIn)
		});
	}
	deps.logger.emit('legal.acceptance.recorded', { count: input.accepted.length });
	return input.accepted.length;
}

/**
 * Registra la renuncia al desistimiento de una compra (BE-FR-26) y devuelve su id, que `payments` guarda en la compra.
 * La versión debe ser la vigente; si no lo es, se rechaza con LEGAL_VERSION_CHANGED.
 */
export function recordWithdrawalWaiver(
	deps: LegalDeps,
	input: {
		readonly userId: string;
		readonly appId: string | null;
		readonly ip: string | null;
		readonly now: EpochMs;
		readonly version: string;
		readonly shownIn?: Locale | undefined;
	}
): string {
	return immediateTransaction(deps.db, (tx) => {
		const current = readCurrentVersion(deps.db, 'withdrawal_waiver', input.now);
		if (current === undefined || current.version !== input.version) {
			deps.logger.emit('legal.acceptance.rejected', {
				reason: 'version_not_current',
				errorCode: 'LEGAL_VERSION_CHANGED'
			});
			throw new AppError('LEGAL_VERSION_CHANGED');
		}
		const id = deps.ids('tac');
		insertAcceptance(tx, {
			id,
			userId: input.userId,
			document: 'withdrawal_waiver',
			version: input.version,
			acceptedAt: input.now,
			ip: input.ip,
			appId: input.appId,
			locale: shownLocaleOf(tx, 'withdrawal_waiver', input.version, input.shownIn)
		});
		return id;
	});
}
