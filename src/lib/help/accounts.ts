// Ayudas de acceso, registro, restablecimiento y aceptación de documentos (spec 011).
import * as m from '$lib/paraglide/messages.js';
import type { HelpContent } from '$lib/shared/help';

export const emailHelp = (): HelpContent => ({
	purpose: m.help_email_purpose(),
	example: m.help_email_example(),
	effects: m.help_email_effects()
});

export const passwordHelp = (): HelpContent => ({
	purpose: m.help_password_purpose()
});

export const passwordNewHelp = (): HelpContent => ({
	purpose: m.help_password_new_purpose(),
	recommended: m.help_password_new_recommended()
});

export const passwordNewResetHelp = (): HelpContent => ({
	purpose: m.help_password_new_purpose(),
	effects: m.help_password_change_effects(),
	recommended: m.help_password_new_recommended()
});

export const passwordConfirmHelp = (): HelpContent => ({
	purpose: m.help_password_confirm_purpose()
});

export const termsHelp = (): HelpContent => ({
	purpose: m.help_terms_purpose(),
	effects: m.help_accept_required_effects()
});

export const privacyHelp = (): HelpContent => ({
	purpose: m.help_privacy_purpose(),
	effects: m.help_accept_required_effects()
});

export const aupHelp = (): HelpContent => ({
	purpose: m.help_aup_purpose(),
	effects: m.help_accept_required_effects()
});

export const ageHelp = (): HelpContent => ({
	purpose: m.help_age_purpose(),
	effects: m.help_accept_required_effects()
});

export const documentsHelp = (): HelpContent => ({
	purpose: m.help_documents_purpose()
});
