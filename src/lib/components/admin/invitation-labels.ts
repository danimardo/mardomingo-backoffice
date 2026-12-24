// Textos de las pantallas de invitaciones de administración (spec 009): estado y errores de campo.
import * as m from '$lib/paraglide/messages.js';

export type InvitationStateKey =
	'pending' | 'sending' | 'send_failed' | 'accepted' | 'expired' | 'revoked';

export function invitationStateLabel(state: InvitationStateKey): string {
	switch (state) {
		case 'pending':
			return m.admin_invitations_state_pending();
		case 'sending':
			return m.admin_invitations_state_sending();
		case 'send_failed':
			return m.admin_invitations_state_send_failed();
		case 'accepted':
			return m.admin_invitations_state_accepted();
		case 'expired':
			return m.admin_invitations_state_expired();
		case 'revoked':
			return m.admin_invitations_state_revoked();
	}
}

export function invitationStateTone(state: InvitationStateKey): 'ok' | 'warn' | 'bad' | 'muted' {
	if (state === 'accepted') return 'ok';
	if (state === 'send_failed') return 'bad';
	return state === 'pending' || state === 'sending' ? 'warn' : 'muted';
}

/** Texto de un error de campo; vacío si no hay. */
export function invitationFieldError(code: string | undefined): string {
	if (code === undefined || code === '') return '';
	switch (code) {
		case 'validation_required':
			return m.validation_required();
		case 'credits_invalid':
			return m.admin_invitations_credits_invalid();
		case 'days_invalid':
			return m.admin_invitations_days_invalid();
		case 'message_too_long':
			return m.admin_invitations_message_too_long();
		case 'reason_too_long':
			return m.validation_reason_too_long();
		case 'contains_email':
			return m.admin_invitations_reason_email();
		default:
			return m.validation_invalid();
	}
}
