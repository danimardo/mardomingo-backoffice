// Acceso a `invitations` y a lo que la aceptación escribe en las tablas de Better Auth (spec 009; ADR 0015; R-03, R-11). Solo
// lee y escribe filas; las reglas viven en `domain/invitation.ts` y la orquestación en `invitations.ts`.
import { and, asc, count, desc, eq, isNotNull, isNull, lt, lte, ne, or, sql } from 'drizzle-orm';
import type { Db } from '$lib/server/db/client';
import type { Tx } from '$lib/server/db/tx';
import type { EpochMs } from '$lib/shared/time';
import { account, invitations, oauthAuthorizations, session, user, verification } from './schema';

type Reader = Db | Tx;

export type InvitationRow = typeof invitations.$inferSelect;
export type NewInvitation = typeof invitations.$inferInsert;

export function invitationById(db: Reader, id: string): InvitationRow | undefined {
	return db.select().from(invitations).where(eq(invitations.id, id)).get();
}

export function invitationByFormKey(db: Reader, formKey: string): InvitationRow | undefined {
	return db.select().from(invitations).where(eq(invitations.formKey, formKey)).get();
}

export function invitationByTokenHash(db: Reader, tokenHash: string): InvitationRow | undefined {
	return db.select().from(invitations).where(eq(invitations.tokenHash, tokenHash)).get();
}

export function pendingInvitationOf(db: Reader, email: string): InvitationRow | undefined {
	return db
		.select()
		.from(invitations)
		.where(and(eq(invitations.email, email), eq(invitations.status, 'pending')))
		.get();
}

export function insertInvitation(tx: Tx, row: NewInvitation): void {
	tx.insert(invitations).values(row).run();
}

export function updateInvitation(tx: Tx, id: string, values: Partial<NewInvitation>): void {
	tx.update(invitations).set(values).where(eq(invitations.id, id)).run();
}

/** Anota el resultado de un envío, solo si desde entonces no ha habido otro (un reenvío posterior manda). */
export function setSendStatus(tx: Tx, id: string, sendCount: number, sent: boolean): void {
	tx.update(invitations)
		.set({ sendStatus: sent ? 'sent' : 'failed' })
		.where(and(eq(invitations.id, id), eq(invitations.sendCount, sendCount)))
		.run();
}

/** Pasa a «caducada» las pendientes cuyo enlace ya venció (R-08); con `email`, solo las de esa dirección. */
export function expireOverdue(tx: Tx, now: EpochMs, email?: string): number {
	const conditions = [eq(invitations.status, 'pending'), lte(invitations.linkExpiresAt, now)];
	if (email !== undefined) conditions.push(eq(invitations.email, email));
	return tx
		.update(invitations)
		.set({ status: 'expired', resolvedAt: sql`${invitations.linkExpiresAt}` })
		.where(and(...conditions))
		.run().changes;
}

export function deleteResolvedBefore(tx: Tx, before: EpochMs): number {
	return tx
		.delete(invitations)
		.where(and(ne(invitations.status, 'pending'), lt(invitations.resolvedAt, before)))
		.run().changes;
}

/** Invitaciones sin aceptar que aún guardan correo, mensaje o enlace. */
export function unpurgedInvitations(db: Reader): InvitationRow[] {
	return db
		.select()
		.from(invitations)
		.where(
			and(
				ne(invitations.status, 'accepted'),
				or(
					isNotNull(invitations.email),
					isNotNull(invitations.message),
					isNotNull(invitations.tokenHash)
				)
			)
		)
		.all();
}

export type InvitationOrder = 'fecha' | 'correo' | 'saldo' | 'estado';
export type SortDirection = 'asc' | 'desc';

export interface ListedRow {
	readonly invitation: InvitationRow;
	/** Correo de la cuenta, si se aceptó: la invitación ya no guarda el suyo. */
	readonly accountEmail: string | null;
}

function orderExpression(order: InvitationOrder, now: EpochMs) {
	if (order === 'correo') return sql`coalesce(${invitations.email}, ${user.email})`;
	if (order === 'saldo') return invitations.amountMicro;
	if (order === 'estado') {
		return sql`CASE
			WHEN ${invitations.status} = 'accepted' THEN 4
			WHEN ${invitations.status} = 'revoked' THEN 3
			WHEN ${invitations.status} = 'expired' OR ${invitations.linkExpiresAt} <= ${now} THEN 2
			WHEN ${invitations.sendStatus} <> 'sent' THEN 1
			ELSE 0 END`;
	}
	return invitations.createdAt;
}

export function invitationPage(
	db: Reader,
	input: {
		readonly order: InvitationOrder;
		readonly direction: SortDirection;
		readonly limit: number;
		readonly offset: number;
		readonly now: EpochMs;
	}
): ListedRow[] {
	const by = input.direction === 'asc' ? asc : desc;
	return db
		.select({ invitation: invitations, accountEmail: user.email })
		.from(invitations)
		.leftJoin(user, and(eq(user.id, invitations.userId), isNull(user.deletedAt)))
		.orderBy(by(orderExpression(input.order, input.now)), by(invitations.id))
		.limit(input.limit)
		.offset(input.offset)
		.all();
}

export function listedInvitation(db: Reader, id: string): ListedRow | undefined {
	return db
		.select({ invitation: invitations, accountEmail: user.email })
		.from(invitations)
		.leftJoin(user, and(eq(user.id, invitations.userId), isNull(user.deletedAt)))
		.where(eq(invitations.id, id))
		.get();
}

export function invitationCount(db: Reader): number {
	return db.select({ total: count() }).from(invitations).get()?.total ?? 0;
}

export function invitationsOfUser(db: Reader, userId: string): InvitationRow[] {
	return db
		.select()
		.from(invitations)
		.where(eq(invitations.userId, userId))
		.orderBy(asc(invitations.createdAt))
		.all();
}

export function clearInvitationReasons(tx: Tx, userId: string): void {
	tx.update(invitations)
		.set({ reason: null, revokeReason: null })
		.where(eq(invitations.userId, userId))
		.run();
}

// ---------------------------------------------------------------------------------------------------------------------
// Cuentas

export function accountByEmail(db: Reader, email: string) {
	const row = db
		.select({
			id: user.id,
			emailVerified: user.emailVerified,
			banned: user.banned,
			deletedAt: user.deletedAt
		})
		.from(user)
		.where(eq(user.email, email))
		.get();
	return row === undefined
		? undefined
		: {
				id: row.id,
				emailVerified: row.emailVerified,
				banned: row.banned,
				deleted: row.deletedAt !== null
			};
}

/** ¿Otra dirección distinta tiene la misma forma normalizada (puntos o `+etiqueta`)? */
export function sharesNormalizedForm(db: Reader, email: string, normalized: string): boolean {
	return (
		db
			.select({ id: user.id })
			.from(user)
			.where(
				and(eq(user.emailNormalized, normalized), ne(user.email, email), isNull(user.deletedAt))
			)
			.get() !== undefined
	);
}

/** Cuenta nueva, ya verificada, con su credencial de email y contraseña en el formato de Better Auth (ADR 0015). */
export function insertVerifiedAccount(
	tx: Tx,
	input: {
		readonly userId: string;
		readonly accountRowId: string;
		readonly email: string;
		readonly emailNormalized: string;
		readonly passwordHash: string;
		readonly now: EpochMs;
	}
): void {
	const at = new Date(input.now);
	tx.insert(user)
		.values({
			id: input.userId,
			email: input.email,
			emailVerified: true,
			emailNormalized: input.emailNormalized,
			createdAt: at,
			updatedAt: at
		})
		.run();
	tx.insert(account)
		.values({
			id: input.accountRowId,
			userId: input.userId,
			accountId: input.userId,
			providerId: 'credential',
			password: input.passwordHash,
			createdAt: at,
			updatedAt: at
		})
		.run();
}

/** Borra una cuenta sin verificar (R-10): credencial, sesiones y aceptaciones caen en cascada. */
export function deleteUnverifiedAccount(tx: Tx, userId: string): void {
	deleteTokensOf(tx, userId);
	tx.delete(user)
		.where(and(eq(user.id, userId), eq(user.emailVerified, false)))
		.run();
}

/** Tokens de recuperación y de cambio de email de la cuenta: guardan su id como valor o dentro de un JSON. */
function deleteTokensOf(tx: Tx, userId: string): void {
	tx.delete(verification)
		.where(
			sql`${verification.value} = ${userId} OR CASE WHEN json_valid(${verification.value}) THEN json_extract(${verification.value}, '$.userId') END = ${userId}`
		)
		.run();
}

/**
 * Deja la cuenta solo con la contraseña nueva (IN-FR-030, R-11): sin sesiones de web ni de apps, sin autorizaciones de
 * escritorio pendientes y sin enlaces de recuperación o de cambio de email. Devuelve cuántas sesiones cerró.
 */
export function resetAccess(
	tx: Tx,
	input: {
		readonly userId: string;
		readonly accountRowId: string;
		readonly passwordHash: string;
		readonly now: EpochMs;
	}
): number {
	const at = new Date(input.now);
	const updated = tx
		.update(account)
		.set({ password: input.passwordHash, updatedAt: at })
		.where(and(eq(account.userId, input.userId), eq(account.providerId, 'credential')))
		.run().changes;
	if (updated === 0) {
		tx.insert(account)
			.values({
				id: input.accountRowId,
				userId: input.userId,
				accountId: input.userId,
				providerId: 'credential',
				password: input.passwordHash,
				createdAt: at,
				updatedAt: at
			})
			.run();
	}
	deleteTokensOf(tx, input.userId);
	tx.delete(oauthAuthorizations).where(eq(oauthAuthorizations.userId, input.userId)).run();
	return tx.delete(session).where(eq(session.userId, input.userId)).run().changes;
}
