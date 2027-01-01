// Ayudas de las operaciones de IA: alta, parámetros y plantilla (spec 011). Solo español.
import * as m from '$lib/paraglide/messages.js';
import type { HelpContent } from '$lib/shared/help';

export const keyHelp = (): HelpContent => ({
	purpose: m.admin_help_op_key_purpose(),
	example: m.admin_help_op_key_example()
});

export const nameHelp = (): HelpContent => ({
	purpose: m.admin_help_op_name_purpose()
});

export const kindHelp = (): HelpContent => ({
	purpose: m.admin_help_op_kind_purpose(),
	effects: m.admin_help_op_kind_effects()
});

export const modelHelp = (): HelpContent => ({
	purpose: m.admin_help_op_model_purpose(),
	example: m.admin_help_op_model_example(),
	effects: m.admin_help_op_model_effects()
});

/** Cambio del modelo de una operación que ya existe (chat e imagen). */
export const modelChangeHelp = (): HelpContent => ({
	purpose: m.admin_help_op_model_change_purpose(),
	example: m.admin_help_op_model_change_example(),
	effects: m.admin_help_op_model_change_effects()
});

export const speechModelChangeHelp = (): HelpContent => ({
	purpose: m.admin_help_op_model_change_purpose(),
	example: m.admin_help_op_speech_model_change_example(),
	effects: m.admin_help_op_speech_model_change_effects()
});

export const groupHelp = (): HelpContent => ({
	purpose: m.admin_help_op_group_purpose(),
	effects: m.admin_help_op_group_effects()
});

export const timeoutHelp = (): HelpContent => ({
	purpose: m.admin_help_op_timeout_purpose(),
	example: m.admin_help_op_timeout_example(),
	effects: m.admin_help_op_timeout_effects()
});

export const tokensHelp = (): HelpContent => ({
	purpose: m.admin_help_op_tokens_purpose(),
	example: m.admin_help_op_tokens_example(),
	effects: m.admin_help_op_tokens_effects()
});

export const temperatureHelp = (): HelpContent => ({
	purpose: m.admin_help_op_temperature_purpose(),
	example: m.admin_help_op_temperature_example(),
	effects: m.admin_help_op_temperature_effects(),
	recommended: m.admin_help_op_temperature_recommended()
});

export const maxCostHelp = (): HelpContent => ({
	purpose: m.admin_help_op_max_cost_purpose(),
	example: m.admin_help_op_max_cost_example(),
	effects: m.admin_help_op_max_cost_effects()
});

export const marginHelp = (): HelpContent => ({
	purpose: m.admin_help_op_margin_purpose(),
	example: m.admin_help_op_margin_example(),
	effects: m.admin_help_op_margin_effects()
});

export const reasoningHelp = (): HelpContent => ({
	purpose: m.admin_help_op_reasoning_purpose(),
	example: m.admin_help_op_reasoning_example(),
	effects: m.admin_help_op_reasoning_effects()
});

export const capabilitiesHelp = (): HelpContent => ({
	purpose: m.admin_help_op_capabilities_purpose(),
	example: m.admin_help_op_capabilities_example(),
	effects: m.admin_help_op_capabilities_effects()
});

export const speechHelp = (): HelpContent => ({
	purpose: m.admin_help_op_speech_purpose(),
	example: m.admin_help_op_speech_example(),
	effects: m.admin_help_op_speech_effects()
});

export const templateHelp = (): HelpContent => ({
	purpose: m.admin_help_op_template_purpose(),
	example: m.admin_help_op_template_example(),
	effects: m.admin_help_op_template_effects()
});
