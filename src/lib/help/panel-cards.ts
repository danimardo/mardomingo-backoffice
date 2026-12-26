// Ayudas de las tarjetas, cifras y columnas del panel (spec 011, lote 4).
import * as m from '$lib/paraglide/messages.js';
import type { HelpContent } from '$lib/shared/help';

export const balanceCardHelp = (): HelpContent => ({
	purpose: m.help_card_balance_purpose()
});

export const welcomeCardHelp = (): HelpContent => ({
	purpose: m.help_card_welcome_purpose()
});

export const packCardHelp = (): HelpContent => ({
	purpose: m.help_card_pack_purpose()
});

export const purchaseCardHelp = (): HelpContent => ({
	purpose: m.help_card_purchase_purpose()
});

export const receiptCardHelp = (): HelpContent => ({
	purpose: m.help_card_receipt_purpose()
});

export const fullInvoiceCardHelp = (): HelpContent => ({
	purpose: m.help_card_full_invoice_purpose()
});

export const invoicesEmptyCardHelp = (): HelpContent => ({
	purpose: m.help_card_invoices_empty_purpose()
});

export const invoicesNoMatchCardHelp = (): HelpContent => ({
	purpose: m.help_card_invoices_no_match_purpose()
});

export const consumptionEmptyCardHelp = (): HelpContent => ({
	purpose: m.help_card_consumption_empty_purpose()
});

export const sessionsEmptyCardHelp = (): HelpContent => ({
	purpose: m.help_card_sessions_empty_purpose()
});

export const sessionCardHelp = (): HelpContent => ({
	purpose: m.help_card_session_purpose()
});

export const profileEmailCardHelp = (): HelpContent => ({
	purpose: m.help_card_profile_email_purpose()
});

export const profileLanguageCardHelp = (): HelpContent => ({
	purpose: m.help_card_profile_language_purpose()
});

export const profileAlertCardHelp = (): HelpContent => ({
	purpose: m.help_card_profile_alert_purpose()
});

export const profilePasswordCardHelp = (): HelpContent => ({
	purpose: m.help_card_profile_password_purpose()
});

export const profileBillingCardHelp = (): HelpContent => ({
	purpose: m.help_card_profile_billing_purpose()
});

export const profileExportCardHelp = (): HelpContent => ({
	purpose: m.help_card_profile_export_purpose()
});

export const profileDeleteCardHelp = (): HelpContent => ({
	purpose: m.help_card_profile_delete_purpose()
});

export const deleteFormCardHelp = (): HelpContent => ({
	purpose: m.help_card_delete_form_purpose()
});

export const deleteAppsCardHelp = (): HelpContent => ({
	purpose: m.help_card_delete_apps_purpose()
});

export const totalHelp = (): HelpContent => ({
	purpose: m.help_total_purpose()
});

export const reservedHelp = (): HelpContent => ({
	purpose: m.help_reserved_purpose()
});

export const eurHelp = (): HelpContent => ({
	purpose: m.help_eur_purpose()
});

export const debtHelp = (): HelpContent => ({
	purpose: m.help_debt_purpose()
});

export const bucketKindHelp = (): HelpContent => ({
	purpose: m.help_bucket_kind_purpose()
});

export const bucketExpiresHelp = (): HelpContent => ({
	purpose: m.help_bucket_expires_purpose()
});

export const bucketModeHelp = (): HelpContent => ({
	purpose: m.help_bucket_mode_purpose()
});

export const onboardingCardHelp = (): HelpContent => ({
	purpose: m.help_card_onboarding_purpose(),
	effects: m.help_card_onboarding_effects()
});

export const profilePhotoCardHelp = (): HelpContent => ({
	purpose: m.help_card_photo_purpose()
});
