// Ayudas de los filtros de auditoría, estadísticas y facturación (spec 011). Solo español.
import * as m from '$lib/paraglide/messages.js';
import type { HelpContent } from '$lib/shared/help';

export const fromHelp = (): HelpContent => ({
	purpose: m.admin_help_from_purpose(),
	example: m.admin_help_from_example()
});

export const toHelp = (): HelpContent => ({
	purpose: m.admin_help_to_purpose(),
	example: m.admin_help_to_example()
});

export const auditEntityHelp = (): HelpContent => ({
	purpose: m.admin_help_audit_entity_purpose(),
	example: m.admin_help_audit_entity_example()
});

export const auditActionHelp = (): HelpContent => ({
	purpose: m.admin_help_audit_action_purpose(),
	example: m.admin_help_audit_action_example()
});

export const statsAppHelp = (): HelpContent => ({
	purpose: m.admin_help_stats_app_purpose(),
	example: m.admin_help_stats_app_example()
});

export const statsOperationHelp = (): HelpContent => ({
	purpose: m.admin_help_stats_operation_purpose(),
	example: m.admin_help_stats_operation_example()
});

export const statsGroupingHelp = (): HelpContent => ({
	purpose: m.admin_help_stats_grouping_purpose()
});

export const statsFunnelHelp = (): HelpContent => ({
	purpose: m.admin_help_stats_funnel_purpose()
});
