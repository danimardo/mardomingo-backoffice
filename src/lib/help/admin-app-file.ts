// Ayudas de importar apps y de los predeterminados (spec 011). Solo español.
import * as m from '$lib/paraglide/messages.js';
import type { HelpContent } from '$lib/shared/help';

export const importFileHelp = (): HelpContent => ({
	purpose: m.admin_help_import_file_purpose(),
	example: m.admin_help_import_file_example(),
	effects: m.admin_help_import_file_effects()
});

export const importTextHelp = (): HelpContent => ({
	purpose: m.admin_help_import_text_purpose(),
	example: m.admin_help_import_text_example(),
	effects: m.admin_help_import_text_effects()
});

export const importActiveHelp = (): HelpContent => ({
	purpose: m.admin_help_import_active_purpose(),
	effects: m.admin_help_import_active_effects()
});

export const importFallbacksHelp = (): HelpContent => ({
	purpose: m.admin_help_import_fallbacks_purpose(),
	example: m.admin_help_import_fallbacks_example()
});

export const importMarginHelp = (): HelpContent => ({
	purpose: m.admin_help_import_margin_purpose(),
	example: m.admin_help_import_margin_example(),
	recommended: m.admin_help_import_margin_recommended()
});

export const importEstimatedHelp = (): HelpContent => ({
	purpose: m.admin_help_import_estimated_purpose(),
	example: m.admin_help_import_estimated_example()
});

export const importPrimaryHelp = (): HelpContent => ({
	purpose: m.admin_help_import_primary_purpose()
});

export const importBackupHelp = (): HelpContent => ({
	purpose: m.admin_help_import_backup_purpose()
});

export const defaultsDataHelp = (): HelpContent => ({
	purpose: m.admin_help_defaults_data_purpose(),
	example: m.admin_help_defaults_data_example(),
	effects: m.admin_help_defaults_data_effects()
});

export const defaultsElementsHelp = (): HelpContent => ({
	purpose: m.admin_help_defaults_elements_purpose(),
	effects: m.admin_help_defaults_elements_effects()
});
