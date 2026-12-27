// Ayudas de la foto de perfil (spec 011).
import * as m from '$lib/paraglide/messages.js';
import type { HelpContent } from '$lib/shared/help';

export const photoFileHelp = (): HelpContent => ({
	purpose: m.help_photo_purpose(),
	effects: m.help_photo_effects()
});

export const photoZoomHelp = (): HelpContent => ({
	purpose: m.help_photo_zoom_purpose()
});

export const photoRemoveHelp = (): HelpContent => ({
	purpose: m.help_photo_remove_purpose(),
	effects: m.help_photo_remove_effects()
});
