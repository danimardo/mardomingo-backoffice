// Ayudas de la lista y la ficha de apps (spec 011, contracts/inventario-ayudas.md). Solo español.
import * as m from '$lib/paraglide/messages.js';
import type { HelpContent } from '$lib/shared/help';

export const slugHelp = (): HelpContent => ({
	purpose: m.admin_help_slug_purpose(),
	example: m.admin_help_slug_example(),
	effects: m.admin_help_slug_effects()
});

export const appNameHelp = (): HelpContent => ({
	purpose: m.admin_help_app_name_purpose(),
	example: m.admin_help_app_name_example(),
	effects: m.admin_help_app_name_effects()
});

export const appDescriptionHelp = (): HelpContent => ({
	purpose: m.admin_help_app_description_purpose(),
	example: m.admin_help_app_description_example(),
	effects: m.admin_help_app_description_effects()
});

export const appSupportHelp = (): HelpContent => ({
	purpose: m.admin_help_app_support_purpose(),
	example: m.admin_help_app_support_example(),
	effects: m.admin_help_app_support_effects()
});

export const postVerifyHelp = (): HelpContent => ({
	purpose: m.admin_help_app_post_verify_purpose(),
	example: m.admin_help_app_post_verify_example(),
	effects: m.admin_help_app_post_verify_effects()
});

export const clientTypesHelp = (): HelpContent => ({
	purpose: m.admin_help_client_types_purpose(),
	example: m.admin_help_client_types_example(),
	effects: m.admin_help_client_types_effects()
});

export const linksHelp = (): HelpContent => ({
	purpose: m.admin_help_links_purpose(),
	example: m.admin_help_links_example(),
	effects: m.admin_help_links_effects()
});

export const syncSchemaHelp = (): HelpContent => ({
	purpose: m.admin_help_sync_schema_purpose(),
	example: m.admin_help_sync_schema_example(),
	effects: m.admin_help_sync_schema_effects()
});

export const originsHelp = (): HelpContent => ({
	purpose: m.admin_help_origins_purpose(),
	example: m.admin_help_origins_example(),
	effects: m.admin_help_origins_effects(),
	recommended: m.admin_help_origins_recommended()
});

export const versionMinHelp = (): HelpContent => ({
	purpose: m.admin_help_version_min_purpose(),
	example: m.admin_help_version_min_example(),
	effects: m.admin_help_version_min_effects()
});

export const versionRecommendedHelp = (): HelpContent => ({
	purpose: m.admin_help_version_recommended_purpose(),
	example: m.admin_help_version_recommended_example(),
	effects: m.admin_help_version_recommended_effects()
});

export const versionEnforceHelp = (): HelpContent => ({
	purpose: m.admin_help_version_enforce_purpose(),
	effects: m.admin_help_version_enforce_effects()
});

export const maintenanceActiveHelp = (): HelpContent => ({
	purpose: m.admin_help_maintenance_active_purpose(),
	effects: m.admin_help_maintenance_active_effects(),
	recommended: m.admin_help_maintenance_active_recommended()
});

export const maintenanceMessageHelp = (): HelpContent => ({
	purpose: m.admin_help_maintenance_message_purpose(),
	example: m.admin_help_maintenance_message_example(),
	effects: m.admin_help_maintenance_message_effects()
});

export const browserLoginHelp = (): HelpContent => ({
	purpose: m.admin_help_browser_login_purpose(),
	effects: m.admin_help_browser_login_effects()
});

export const browserPathHelp = (): HelpContent => ({
	purpose: m.admin_help_browser_path_purpose(),
	example: m.admin_help_browser_path_example(),
	recommended: m.admin_help_browser_path_recommended()
});

export const overridesHelp = (): HelpContent => ({
	purpose: m.admin_help_overrides_purpose(),
	example: m.admin_help_overrides_example(),
	effects: m.admin_help_overrides_effects(),
	recommended: m.admin_help_overrides_recommended()
});
