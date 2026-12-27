// Ayudas del cambio de correo y contraseña, el borrado de la cuenta y los documentos pendientes (spec 011).
import * as m from '$lib/paraglide/messages.js';
import type { HelpContent } from '$lib/shared/help';

export const newEmailHelp = (): HelpContent => ({
	purpose: m.help_new_email_purpose(),
	example: m.help_email_example(),
	effects: m.help_new_email_effects()
});

export const currentPasswordHelp = (): HelpContent => ({
	purpose: m.help_password_current_purpose()
});

export const changedPasswordHelp = (): HelpContent => ({
	purpose: m.help_password_new_purpose(),
	effects: m.help_password_change_effects(),
	recommended: m.help_password_new_recommended()
});

export const repeatPasswordHelp = (): HelpContent => ({
	purpose: m.help_password_confirm_purpose()
});

export const deletePasswordHelp = (): HelpContent => ({
	purpose: m.help_delete_password_purpose()
});

export const deleteConfirmHelp = (): HelpContent => ({
	purpose: m.help_delete_confirm_purpose(),
	effects: m.help_delete_effects()
});

export const pendingDocumentsHelp = (): HelpContent => ({
	purpose: m.help_documents_purpose(),
	effects: m.help_documents_effects()
});
