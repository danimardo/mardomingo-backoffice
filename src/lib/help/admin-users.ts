// Ayudas de las pantallas de usuarios e invitaciones (spec 011). Solo español.
import * as m from '$lib/paraglide/messages.js';
import type { HelpContent } from '$lib/shared/help';

export const searchHelp = (): HelpContent => ({
	purpose: m.admin_help_users_search_purpose(),
	example: m.admin_help_users_search_example()
});

export const fromHelp = (): HelpContent => ({
	purpose: m.admin_help_from_purpose(),
	example: m.admin_help_from_example()
});

export const toHelp = (): HelpContent => ({
	purpose: m.admin_help_to_purpose(),
	example: m.admin_help_to_example()
});

export const orderHelp = (): HelpContent => ({
	purpose: m.admin_help_order_purpose()
});

export const adjustAmountHelp = (): HelpContent => ({
	purpose: m.admin_help_adjust_amount_purpose(),
	example: m.admin_help_adjust_amount_example(),
	effects: m.admin_help_adjust_amount_effects()
});

export const adjustTypeHelp = (): HelpContent => ({
	purpose: m.admin_help_adjust_type_purpose(),
	effects: m.admin_help_adjust_type_effects()
});

export const adjustKindHelp = (): HelpContent => ({
	purpose: m.admin_help_adjust_kind_purpose(),
	effects: m.admin_help_adjust_kind_effects()
});

export const adjustExpiresHelp = (): HelpContent => ({
	purpose: m.admin_help_adjust_expires_purpose(),
	example: m.admin_help_adjust_expires_example()
});

export const refundAmountHelp = (): HelpContent => ({
	purpose: m.admin_help_refund_amount_purpose(),
	example: m.admin_help_refund_amount_example(),
	effects: m.admin_help_refund_amount_effects()
});

export const refundCreditsHelp = (): HelpContent => ({
	purpose: m.admin_help_refund_credits_purpose(),
	example: m.admin_help_refund_credits_example(),
	effects: m.admin_help_refund_credits_effects()
});

export const inviteEmailHelp = (): HelpContent => ({
	purpose: m.admin_help_invite_email_purpose(),
	example: m.admin_help_invite_email_example(),
	effects: m.admin_help_invite_email_effects()
});

export const inviteCreditsHelp = (): HelpContent => ({
	purpose: m.admin_help_invite_credits_purpose(),
	example: m.admin_help_invite_credits_example()
});

export const inviteExpiryHelp = (): HelpContent => ({
	purpose: m.admin_help_invite_expiry_purpose()
});

export const inviteDaysHelp = (): HelpContent => ({
	purpose: m.admin_help_invite_days_purpose(),
	example: m.admin_help_invite_days_example()
});

export const inviteLanguageHelp = (): HelpContent => ({
	purpose: m.admin_help_invite_language_purpose()
});

export const inviteMessageHelp = (): HelpContent => ({
	purpose: m.admin_help_invite_message_purpose(),
	example: m.admin_help_invite_message_example(),
	effects: m.admin_help_invite_message_effects()
});

export const inviteNoCapHelp = (): HelpContent => ({
	purpose: m.admin_help_invite_nocap_purpose(),
	effects: m.admin_help_invite_nocap_effects(),
	recommended: m.admin_help_invite_nocap_recommended()
});

export const eraseConfirmHelp = (): HelpContent => ({
	purpose: m.admin_help_erase_confirm_purpose(),
	effects: m.admin_help_erase_confirm_effects()
});
