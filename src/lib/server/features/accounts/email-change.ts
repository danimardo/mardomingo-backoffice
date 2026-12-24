// Cambio de email de la cuenta (W27 y W14; BE-FR-66, BE-FR-45; T266). Dos pasos: pedir (contraseña actual, límite por IP y un
// enlace de 24 h a la dirección NUEVA) y confirmar (el enlace aplica el cambio, cierra las demás sesiones, la actual se
// conserva (C-19), y avisa a la dirección ANTERIOR). No hay bienvenida nueva: el alta ya se concedió. Una dirección de otra cuenta responde igual que una libre, sin email.
// La contraseña actual se limita con el contador de sesión de la cuenta, compartido con el cambio de contraseña y el borrado
// (BE-FR-45, BE-FR-67; C-24; ver `password-attempts.ts`): con el bloqueo vigente, o con el fallo que alcanza el umbral, se
// lanza `LOGIN_TEMPORARILY_LOCKED` con los minutos que faltan.
import { createHash, randomBytes } from 'node:crypto';
import { and, eq, ne } from 'drizzle-orm';
import { verifyPassword } from 'better-auth/crypto';
import { immediateTransaction } from '$lib/server/db/tx';
import { sendAccountEmail } from '$lib/server/features/notifications';
import { localeOfUser } from './locale';
import { AppError } from '$lib/server/shared/errors';
import { normalizeEmail } from './domain/email';
import { lockReachedBy, reservePasswordAttempt, sessionAttemptKeyOf } from './password-attempts';
import { deleteResetTokens } from './pending-tokens';
import { clearLoginAttempts } from './repository';
import { account, session, user, verification } from './schema';
import { ipRateLimited, type AccountsDeps } from './service';

export const EMAIL_CHANGE_TTL_MS = 24 * 60 * 60 * 1000;
/** Peticiones de cambio de email por IP y hora (BE-FR-45). */
export const EMAIL_CHANGE_PER_IP_HOUR = 5;
const HOUR_MS = 60 * 60 * 1000;
const IDENTIFIER_PREFIX = 'email-change:';

interface ChangePayload {
	readonly userId: string;
	readonly newEmail: string;
	readonly normalized: string;
}

export type EmailChangeRequestOutcome = 'sent' | 'wrong_password';
export type EmailChangeConfirmOutcome =
	| {
			readonly outcome: 'applied';
			readonly sessionsClosed: number;
			/** La sesión actual era de la cuenta del cambio y se conservó (W14: redirige al perfil; si no, al login). */
			readonly sessionKept: boolean;
	  }
	| { readonly outcome: 'expired' | 'invalid' | 'taken' };

function sha256Hex(text: string): string {
	return createHash('sha256').update(text, 'utf8').digest('hex');
}

function payloadOf(raw: string): ChangePayload | null {
	const parsed: unknown = JSON.parse(raw);
	if (typeof parsed !== 'object' || parsed === null) return null;
	if (!('userId' in parsed) || !('newEmail' in parsed) || !('normalized' in parsed)) return null;
	const { userId, newEmail, normalized } = parsed;
	if (
		typeof userId !== 'string' ||
		typeof newEmail !== 'string' ||
		typeof normalized !== 'string'
	) {
		return null;
	}
	return { userId, newEmail, normalized };
}

/** Pide el cambio: comprueba la contraseña, el límite por IP y envía el enlace a la dirección nueva. */
export async function requestEmailChange(
	deps: AccountsDeps,
	input: {
		readonly userId: string;
		readonly currentPassword: string;
		readonly newEmail: string;
		readonly remoteIp: string | null;
		readonly publicWebUrl: string;
	}
): Promise<EmailChangeRequestOutcome> {
	const now = deps.clock.now();
	if (input.remoteIp !== null) {
		ipRateLimited(deps, 'email_change', input.remoteIp, now, HOUR_MS, EMAIL_CHANGE_PER_IP_HOUR);
	}

	// Reserva atómica antes de comprobar la contraseña actual (C-24).
	const attempt = reservePasswordAttempt(deps, sessionAttemptKeyOf(deps, input.userId));
	if (attempt.kind === 'locked') {
		deps.logger.emit('accounts.email_change.rejected', { reason: 'locked' });
		throw new AppError('LOGIN_TEMPORARILY_LOCKED', {
			retryAfterMinutes: attempt.retryAfterMinutes
		});
	}

	const rows = deps.db
		.select({ email: user.email, password: account.password })
		.from(user)
		.innerJoin(account, and(eq(account.userId, user.id), eq(account.providerId, 'credential')))
		.where(eq(user.id, input.userId))
		.all();
	const current = rows.at(0);
	const currentEmail: string | undefined = current?.email;
	const passwordHash: string | null | undefined = current?.password;
	const valid =
		passwordHash != null &&
		(await verifyPassword({ hash: passwordHash, password: input.currentPassword }));
	if (!valid) {
		const lockMinutes = lockReachedBy(attempt);
		if (lockMinutes !== null) {
			deps.logger.emit('accounts.email_change.rejected', { reason: 'locked' });
			throw new AppError('LOGIN_TEMPORARILY_LOCKED', { retryAfterMinutes: lockMinutes });
		}
		deps.logger.emit('accounts.email_change.rejected', { reason: 'wrong_password' });
		return 'wrong_password';
	}
	immediateTransaction(deps.db, (tx) => {
		clearLoginAttempts(tx, attempt.key);
	});

	const newNormalized = normalizeEmail(input.newEmail);
	const taken = deps.db
		.select({ id: user.id })
		.from(user)
		.where(and(eq(user.emailNormalized, newNormalized), ne(user.id, input.userId)))
		.get();
	// Solo la misma dirección exacta no es un cambio: la forma normalizada propia (`pepe+trabajo@` → `pepe@`) sí se admite (C-23).
	const sameAddress = input.newEmail.trim().toLowerCase() === (currentEmail ?? '').toLowerCase();
	// Igual que una dirección libre: la respuesta no revela si la dirección pertenece a otra cuenta (CA3).
	if (taken !== undefined || sameAddress) {
		deps.logger.emit('accounts.email_change.requested', { status: 'suppressed' });
		return 'sent';
	}

	const token = randomBytes(32).toString('base64url');
	const payload: ChangePayload = {
		userId: input.userId,
		newEmail: input.newEmail.trim().toLowerCase(),
		normalized: newNormalized
	};
	deps.db
		.insert(verification)
		.values({
			id: randomBytes(16).toString('hex'),
			identifier: `${IDENTIFIER_PREFIX}${sha256Hex(token)}`,
			value: JSON.stringify(payload),
			expiresAt: new Date(now + EMAIL_CHANGE_TTL_MS),
			createdAt: new Date(now),
			updatedAt: new Date(now)
		})
		.run();

	// Aviso de seguridad a la dirección ACTUAL (C-15): sin la dirección nueva ni enlace, para que el titular lo vea a tiempo.
	// Sin esperar el envío (C-17): solo sale cuando la dirección está libre, y esperarlo revelaría por el tiempo que no lo está.
	const locale = localeOfUser(deps.db, input.userId);
	deps.emails.dispatch(() =>
		sendAccountEmail(deps.notifications, {
			reason: 'email_change_requested_notice',
			to: currentEmail ?? '',
			locale,
			idempotencyKey: `email-change-notice-${sha256Hex(token)}`
		})
	);
	deps.emails.dispatch(() =>
		sendAccountEmail(deps.notifications, {
			reason: 'email_change_verify',
			to: payload.newEmail,
			locale,
			link: `${input.publicWebUrl}/email/confirmar?token=${encodeURIComponent(token)}`,
			idempotencyKey: `email-change-${sha256Hex(token)}`
		})
	);
	deps.logger.emit('accounts.email_change.requested', { status: 'sent' });
	return 'sent';
}

/**
 * Aplica el cambio desde el enlace: un solo uso, 24 h, cierra las sesiones de la cuenta salvo la actual (`currentSessionId`,
 * si es de esa cuenta; W14) y avisa a la dirección anterior.
 */
export function confirmEmailChange(
	deps: AccountsDeps,
	token: string,
	currentSessionId: string | null = null
): EmailChangeConfirmOutcome {
	const now = deps.clock.now();
	const identifier = `${IDENTIFIER_PREFIX}${sha256Hex(token)}`;
	const row = deps.db
		.select()
		.from(verification)
		.where(eq(verification.identifier, identifier))
		.get();
	if (row === undefined) {
		deps.logger.emit('accounts.email_change.rejected', { reason: 'invalid' });
		return { outcome: 'invalid' };
	}
	const payload = payloadOf(row.value);
	if (payload === null) return { outcome: 'invalid' };
	if (row.expiresAt.getTime() < now) {
		deps.db.delete(verification).where(eq(verification.identifier, identifier)).run();
		deps.logger.emit('accounts.email_change.rejected', { reason: 'expired' });
		return { outcome: 'expired' };
	}

	const result = immediateTransaction(deps.db, (tx) => {
		const still = tx
			.select({ id: verification.id })
			.from(verification)
			.where(eq(verification.identifier, identifier))
			.get();
		if (still === undefined) return { outcome: 'invalid' as const };

		const taken = tx
			.select({ id: user.id })
			.from(user)
			.where(and(eq(user.emailNormalized, payload.normalized), ne(user.id, payload.userId)))
			.get();
		if (taken !== undefined) return { outcome: 'taken' as const };

		const owner = tx
			.select({ email: user.email })
			.from(user)
			.where(eq(user.id, payload.userId))
			.get();
		if (owner === undefined) return { outcome: 'invalid' as const };

		tx.update(user)
			.set({ email: payload.newEmail, emailNormalized: payload.normalized })
			.where(eq(user.id, payload.userId))
			.run();
		tx.delete(verification).where(eq(verification.identifier, identifier)).run();
		// Los enlaces de recuperación enviados a la dirección anterior dejan de valer (C-15).
		deleteResetTokens(tx, payload.userId);
		const kept =
			currentSessionId === null
				? undefined
				: tx
						.select({ id: session.id })
						.from(session)
						.where(and(eq(session.id, currentSessionId), eq(session.userId, payload.userId)))
						.get();
		const closed = tx
			.delete(session)
			.where(
				kept === undefined
					? eq(session.userId, payload.userId)
					: and(eq(session.userId, payload.userId), ne(session.id, kept.id))
			)
			.run();
		return {
			outcome: 'applied' as const,
			previousEmail: owner.email,
			sessionsClosed: closed.changes,
			locale: localeOfUser(tx, payload.userId),
			sessionKept: kept !== undefined
		};
	});

	if (result.outcome !== 'applied') {
		deps.logger.emit('accounts.email_change.rejected', { reason: result.outcome });
		return { outcome: result.outcome };
	}
	deps.emails.dispatch(() =>
		sendAccountEmail(deps.notifications, {
			reason: 'email_changed_notice',
			to: result.previousEmail,
			locale: result.locale,
			idempotencyKey: `email-changed-${sha256Hex(token)}`
		})
	);
	deps.logger.emit('accounts.email_change.applied', { count: result.sessionsClosed });
	deps.logger.emit('accounts.session.revoked', {
		reason: 'email_changed',
		count: result.sessionsClosed
	});
	return {
		outcome: 'applied',
		sessionsClosed: result.sessionsClosed,
		sessionKept: result.sessionKept
	};
}
