// Ayuda de los textos en otros idiomas de un contenido de administración (spec 011). Solo español.
import * as m from '$lib/paraglide/messages.js';
import type { HelpContent } from '$lib/shared/help';

export const translationHelp = (): HelpContent => ({
	purpose: m.admin_help_translation_purpose(),
	effects: m.admin_help_translation_effects()
});
