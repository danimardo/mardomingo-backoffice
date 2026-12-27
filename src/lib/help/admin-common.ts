// Ayudas comunes de administración (spec 011): motivo y confirmación de todas las acciones. Solo español.
import * as m from '$lib/paraglide/messages.js';
import type { HelpContent } from '$lib/shared/help';

export const reasonHelp = (): HelpContent => ({
	purpose: m.admin_help_reason_purpose(),
	example: m.admin_help_reason_example(),
	effects: m.admin_help_reason_effects()
});

export const confirmHelp = (): HelpContent => ({
	purpose: m.admin_help_confirm_purpose(),
	effects: m.admin_help_confirm_effects(),
	recommended: m.admin_help_confirm_recommended()
});
