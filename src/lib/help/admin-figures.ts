// Ayudas de cifras y secciones de administración (spec 011, lote 4). Solo español.
import * as m from '$lib/paraglide/messages.js';
import type { HelpContent } from '$lib/shared/help';

export const brakeHelp = (): HelpContent => ({
	purpose: m.admin_help_brake_purpose(),
	effects: m.admin_help_brake_effects()
});

export const groupApplyHelp = (): HelpContent => ({
	purpose: m.admin_help_group_apply_purpose(),
	effects: m.admin_help_group_apply_effects()
});

export const marginHelp = (): HelpContent => ({
	purpose: m.admin_help_stats_margin_purpose()
});

export const absorbedDebtHelp = (): HelpContent => ({
	purpose: m.admin_help_stats_debt_purpose()
});

export const absorbedReplayHelp = (): HelpContent => ({
	purpose: m.admin_help_stats_replay_purpose()
});

export const funnelHelp = (): HelpContent => ({
	purpose: m.admin_help_stats_funnel_purpose_card()
});
