// Acceso a `oauth_authorizations` (spec 003; data-model.md). Solo guarda resúmenes `sha256` del identificador de la solicitud y
// del código: ninguno de los dos se puede recuperar de la base. Las lecturas van por `Db` y las escrituras por `Tx`; las
// transiciones son actualizaciones condicionadas por el estado y la caducidad, de modo que dos peticiones simultáneas no
// pueden ganar las dos (el servicio las envuelve en una transacción inmediata, sin `await` dentro).
import { createHash } from 'node:crypto';
import { and, eq, gt, inArray, lt } from 'drizzle-orm';
import type { Db } from '$lib/server/db/client';
import type { Tx } from '$lib/server/db/tx';
import type { EpochMs } from '$lib/shared/time';
import { authRateLimits, oauthAuthorizations, session } from './schema';

export type OAuthAuthorization = typeof oauthAuthorizations.$inferSelect;

/** `sha256` hexadecimal: el resumen que se guarda del identificador de la solicitud y del código. */
export function digestOf(value: string): string {
	return createHash('sha256').update(value, 'utf8').digest('hex');
}

export interface NewAuthorization {
	readonly id: string;
	readonly requestHash: string;
	readonly appId: string;
	readonly redirectUri: string;
	readonly state: string;
	readonly codeChallenge: string;
	readonly intent: 'login' | 'register';
	readonly deviceName: string | null;
	readonly now: EpochMs;
	readonly expiresAt: EpochMs;
}

export function insertAuthorization(tx: Tx, row: NewAuthorization): void {
	tx.insert(oauthAuthorizations)
		.values({
			id: row.id,
			requestHash: row.requestHash,
			appId: row.appId,
			redirectUri: row.redirectUri,
			state: row.state,
			codeChallenge: row.codeChallenge,
			intent: row.intent,
			deviceName: row.deviceName,
			status: 'pending',
			expiresAt: row.expiresAt,
			createdAt: row.now
		})
		.run();
}

export function findByRequestHash(
	db: Db | Tx,
	requestHash: string
): OAuthAuthorization | undefined {
	return db
		.select()
		.from(oauthAuthorizations)
		.where(eq(oauthAuthorizations.requestHash, requestHash))
		.get();
}

export function findByCodeHash(db: Db | Tx, codeHash: string): OAuthAuthorization | undefined {
	return db
		.select()
		.from(oauthAuthorizations)
		.where(eq(oauthAuthorizations.codeHash, codeHash))
		.get();
}

/** `pending` → `approved`, con el código (solo su resumen) y su caducidad. `false` si ya no estaba pendiente o caducó. */
export function approveAuthorization(
	tx: Tx,
	input: {
		readonly id: string;
		readonly userId: string;
		readonly codeHash: string;
		readonly codeExpiresAt: EpochMs;
		readonly now: EpochMs;
	}
): boolean {
	const result = tx
		.update(oauthAuthorizations)
		.set({
			status: 'approved',
			userId: input.userId,
			codeHash: input.codeHash,
			codeExpiresAt: input.codeExpiresAt
		})
		.where(
			and(
				eq(oauthAuthorizations.id, input.id),
				eq(oauthAuthorizations.status, 'pending'),
				gt(oauthAuthorizations.expiresAt, input.now)
			)
		)
		.run();
	return result.changes === 1;
}

/** `pending` → `denied`. `false` si ya no estaba pendiente. */
export function denyAuthorization(tx: Tx, id: string): boolean {
	const result = tx
		.update(oauthAuthorizations)
		.set({ status: 'denied' })
		.where(and(eq(oauthAuthorizations.id, id), eq(oauthAuthorizations.status, 'pending')))
		.run();
	return result.changes === 1;
}

/**
 * `approved` → `redeemed` solo si el código sigue vigente. Si no afecta a ninguna fila, otro canje llegó antes (o caducó):
 * quien llama debe fallar.
 */
export function claimCode(tx: Tx, id: string, now: EpochMs): boolean {
	const result = tx
		.update(oauthAuthorizations)
		.set({ status: 'redeemed', redeemedAt: now })
		.where(
			and(
				eq(oauthAuthorizations.id, id),
				eq(oauthAuthorizations.status, 'approved'),
				gt(oauthAuthorizations.codeExpiresAt, now)
			)
		)
		.run();
	return result.changes === 1;
}

/** Guarda la sesión emitida con el código, para poder revocarla si el código se reutiliza. */
export function attachSession(tx: Tx, id: string, sessionId: string): void {
	tx.update(oauthAuthorizations).set({ sessionId }).where(eq(oauthAuthorizations.id, id)).run();
}

/**
 * Pasa la solicitud a `revoked` desde `approved` o `redeemed` y devuelve la sesión emitida (si la había) para cerrarla. Un
 * código que falla la comprobación o se reutiliza no puede volver a probarse.
 */
export function revokeAuthorization(tx: Tx, id: string): { readonly sessionId: string | null } {
	const row = tx
		.select({ sessionId: oauthAuthorizations.sessionId })
		.from(oauthAuthorizations)
		.where(
			and(
				eq(oauthAuthorizations.id, id),
				inArray(oauthAuthorizations.status, ['approved', 'redeemed'])
			)
		)
		.get();
	if (row === undefined) return { sessionId: null };
	tx.update(oauthAuthorizations)
		.set({ status: 'revoked' })
		.where(eq(oauthAuthorizations.id, id))
		.run();
	return { sessionId: row.sessionId };
}

/** Borra la sesión por su id (la que se emitió con un código reutilizado). Devuelve cuántas filas borró. */
export function deleteSessionById(tx: Tx, sessionId: string): number {
	return tx.delete(session).where(eq(session.id, sessionId)).run().changes;
}

/** Purga: filas creadas antes del corte, en cualquier estado (OA-FR-13). */
export function purgeAuthorizations(tx: Tx, before: EpochMs): number {
	return tx.delete(oauthAuthorizations).where(lt(oauthAuthorizations.createdAt, before)).run()
		.changes;
}

/** Fallos acumulados en la ventana vigente de un contador, sin contarlos (lectura). 0 si no hay ventana vigente. */
export function failuresInWindow(
	db: Db | Tx,
	scope: 'oauth_token',
	key: string,
	now: EpochMs,
	windowMs: number
): { readonly count: number; readonly windowStart: EpochMs } | null {
	const row = db
		.select({ count: authRateLimits.count, windowStart: authRateLimits.windowStart })
		.from(authRateLimits)
		.where(and(eq(authRateLimits.scope, scope), eq(authRateLimits.ip, key)))
		.get();
	if (row === undefined || row.windowStart <= now - windowMs) return null;
	return row;
}
