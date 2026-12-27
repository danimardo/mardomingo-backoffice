// Ayudas de los filtros, las preferencias y el perfil del panel (spec 011).
import * as m from '$lib/paraglide/messages.js';
import type { HelpContent } from '$lib/shared/help';

export const accountEmailHelp = (): HelpContent => ({
	purpose: m.help_email_purpose(),
	effects: m.help_email_effects()
});

export const localeHelp = (): HelpContent => ({
	purpose: m.help_locale_purpose(),
	effects: m.help_locale_effects()
});

export const thresholdHelp = (): HelpContent => ({
	purpose: m.help_threshold_purpose(),
	example: m.help_threshold_example(),
	effects: m.help_threshold_effects()
});

export const fromHelp = (): HelpContent => ({
	purpose: m.help_from_purpose(),
	example: m.help_date_example(),
	effects: m.help_filter_effects()
});

export const toHelp = (): HelpContent => ({
	purpose: m.help_to_purpose(),
	example: m.help_date_example(),
	effects: m.help_filter_effects()
});

export const appFilterHelp = (): HelpContent => ({
	purpose: m.help_filter_app_purpose(),
	effects: m.help_filter_effects()
});

export const orderHelp = (): HelpContent => ({
	purpose: m.help_filter_order_purpose(),
	effects: m.help_filter_effects()
});

export const kindFilterHelp = (): HelpContent => ({
	purpose: m.help_filter_kind_purpose(),
	effects: m.help_filter_effects()
});
