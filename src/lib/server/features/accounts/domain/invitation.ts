// Reglas de una invitación (spec 009; IN-FR-002, 004, 005, 013, 024, 026). Puro: sin I/O; el reloj llega por parámetro. Los
// plazos los fija la especificación, por eso son constantes y no parámetros (R-08).
import { DAY_MS } from '$lib/shared/dates';
import { reasonIssueOf, type ReasonIssue } from '$lib/shared/reason';

export const INVITATION_LINK_TTL_MS = 7 * DAY_MS;
export const INVITATION_RETENTION_MS = 30 * DAY_MS;
export const RESEND_MIN_INTERVAL_MS = 60_000;
export const EXPIRY_DAYS_DEFAULT = 90;
export const EXPIRY_DAYS_MAX = 365;
export const MESSAGE_MAX_LENGTH = 500;
export const INVITATION_CREDITS_MAX = 100_000;

export type InvitationStatus = 'pending' | 'expired' | 'revoked' | 'accepted';
export type SendStatus = 'sending' | 'sent' | 'failed';
export type InvitationState = 'pending' | 'send_failed' | 'expired' | 'revoked' | 'accepted';

/** Estado que se muestra: una pendiente puede estar vencida o sin envío confirmado. */
export function invitationStateOf(
	row: {
		readonly status: InvitationStatus;
		readonly sendStatus: SendStatus;
		readonly linkExpiresAt: number;
	},
	now: number
): InvitationState {
	if (row.status !== 'pending') return row.status;
	if (row.linkExpiresAt <= now) return 'expired';
	return row.sendStatus === 'sent' ? 'pending' : 'send_failed';
}

export function isLinkUsable(
	row: { readonly status: InvitationStatus; readonly linkExpiresAt: number },
	now: number
): boolean {
	return row.status === 'pending' && row.linkExpiresAt > now;
}

/** ¿La cuenta con ese correo impide invitarlo? Una verificada o bloqueada y no borrada (IN-FR-004). */
export function blocksInvitation(
	account:
		| { readonly emailVerified: boolean; readonly banned: boolean; readonly deleted: boolean }
		| undefined
): boolean {
	return account !== undefined && !account.deleted && (account.emailVerified || account.banned);
}

export function creditsFitInvitation(credits: number): boolean {
	return Number.isInteger(credits) && credits >= 0 && credits <= INVITATION_CREDITS_MAX;
}

export function expiryDaysFit(days: number | null): boolean {
	return days === null || (Number.isInteger(days) && days >= 1 && days <= EXPIRY_DAYS_MAX);
}

/** Caracteres de control (salvo tabulador y salto de línea) y de cambio de dirección del texto. */
function isForbiddenInMessage(code: number): boolean {
	if (code === 9 || code === 10 || code === 13) return false;
	if (code < 32 || (code >= 127 && code <= 159)) return true;
	return (code >= 0x202a && code <= 0x202e) || (code >= 0x2066 && code <= 0x2069);
}

export function messageIssueOf(message: string): 'too_long' | 'control' | null {
	if (message.length > MESSAGE_MAX_LENGTH) return 'too_long';
	// Por unidades UTF-16: ninguno de los rangos prohibidos está fuera del plano básico.
	const forbidden = message.split('').some((unit) => isForbiddenInMessage(unit.charCodeAt(0)));
	return forbidden ? 'control' : null;
}

const EMAIL_LIKE = /\S@\S+\.\S/;

/** El motivo llega a la auditoría, que no guarda correos (R-13). */
export function invitationReasonIssueOf(reason: string): ReasonIssue | 'contains_email' | null {
	return reasonIssueOf(reason) ?? (EMAIL_LIKE.test(reason) ? 'contains_email' : null);
}

export function resendWaitMs(lastSentAt: number, now: number): number {
	return Math.max(0, lastSentAt + RESEND_MIN_INTERVAL_MS - now);
}

/** ¿Toca borrar el correo, el mensaje y el enlace? 30 días después de anular o de caducar (IN-FR-026). */
export function purgeDueOf(
	row: {
		readonly status: InvitationStatus;
		readonly linkExpiresAt: number;
		readonly resolvedAt: number | null;
	},
	now: number
): boolean {
	const limit = now - INVITATION_RETENTION_MS;
	if (row.status === 'accepted') return false;
	if (row.status === 'revoked') return row.resolvedAt !== null && row.resolvedAt <= limit;
	return row.linkExpiresAt <= limit;
}
