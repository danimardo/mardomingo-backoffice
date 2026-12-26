// Ayudas de anuncios, textos legales, tipo de cambio, precio orientativo y aviso de Mistral (spec 011). Solo español.
import * as m from '$lib/paraglide/messages.js';
import type { HelpContent } from '$lib/shared/help';

export const annAppHelp = (): HelpContent => ({
	purpose: m.admin_help_ann_app_purpose(),
	effects: m.admin_help_ann_app_effects()
});

export const annLevelHelp = (): HelpContent => ({
	purpose: m.admin_help_ann_level_purpose(),
	example: m.admin_help_ann_level_example(),
	effects: m.admin_help_ann_level_effects()
});

export const annMinHelp = (): HelpContent => ({
	purpose: m.admin_help_ann_min_purpose(),
	example: m.admin_help_ann_min_example(),
	recommended: m.admin_help_ann_min_recommended()
});

export const annMaxHelp = (): HelpContent => ({
	purpose: m.admin_help_ann_max_purpose(),
	example: m.admin_help_ann_max_example(),
	recommended: m.admin_help_ann_max_recommended()
});

export const annMessageHelp = (): HelpContent => ({
	purpose: m.admin_help_ann_message_purpose(),
	example: m.admin_help_ann_message_example(),
	effects: m.admin_help_ann_message_effects()
});

export const annLinkHelp = (): HelpContent => ({
	purpose: m.admin_help_ann_link_purpose(),
	example: m.admin_help_ann_link_example()
});

export const annStartHelp = (): HelpContent => ({
	purpose: m.admin_help_ann_start_purpose(),
	example: m.admin_help_ann_start_example(),
	effects: m.admin_help_ann_start_effects()
});

export const annEndHelp = (): HelpContent => ({
	purpose: m.admin_help_ann_end_purpose(),
	example: m.admin_help_ann_end_example(),
	effects: m.admin_help_ann_end_effects()
});

export const annIdHelp = (): HelpContent => ({
	purpose: m.admin_help_ann_id_purpose(),
	example: m.admin_help_ann_id_example()
});

export const legalDocumentHelp = (): HelpContent => ({
	purpose: m.admin_help_legal_document_purpose(),
	example: m.admin_help_legal_document_example()
});

export const legalVersionHelp = (): HelpContent => ({
	purpose: m.admin_help_legal_version_purpose(),
	example: m.admin_help_legal_version_example(),
	effects: m.admin_help_legal_version_effects()
});

export const legalContentHelp = (): HelpContent => ({
	purpose: m.admin_help_legal_content_purpose(),
	example: m.admin_help_legal_content_example(),
	effects: m.admin_help_legal_content_effects()
});

export const legalReacceptHelp = (): HelpContent => ({
	purpose: m.admin_help_legal_reaccept_purpose(),
	effects: m.admin_help_legal_reaccept_effects(),
	recommended: m.admin_help_legal_reaccept_recommended()
});

export const legalEnDocumentHelp = (): HelpContent => ({
	purpose: m.admin_help_legal_en_document_purpose(),
	example: m.admin_help_legal_en_document_example()
});

export const legalEnVersionHelp = (): HelpContent => ({
	purpose: m.admin_help_legal_en_version_purpose(),
	example: m.admin_help_legal_en_version_example()
});

export const legalEnContentHelp = (): HelpContent => ({
	purpose: m.admin_help_legal_en_content_purpose(),
	example: m.admin_help_legal_en_content_example(),
	effects: m.admin_help_legal_en_content_effects()
});

export const fxPpmHelp = (): HelpContent => ({
	purpose: m.admin_help_fx_ppm_purpose(),
	example: m.admin_help_fx_ppm_example(),
	effects: m.admin_help_fx_ppm_effects(),
	recommended: m.admin_help_fx_ppm_recommended()
});

export const priceOperationHelp = (): HelpContent => ({
	purpose: m.admin_help_price_operation_purpose(),
	example: m.admin_help_price_operation_example()
});

export const priceMicroHelp = (): HelpContent => ({
	purpose: m.admin_help_price_micro_purpose(),
	example: m.admin_help_price_micro_example(),
	effects: m.admin_help_price_micro_effects(),
	recommended: m.admin_help_price_micro_recommended()
});

export const mistralErrorHelp = (): HelpContent => ({
	purpose: m.admin_help_mistral_error_purpose(),
	effects: m.admin_help_mistral_error_effects()
});
