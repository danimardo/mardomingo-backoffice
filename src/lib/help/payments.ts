// Ayudas de la compra y de los datos de facturación (spec 011).
import * as m from '$lib/paraglide/messages.js';
import type { HelpContent } from '$lib/shared/help';

export const waiverHelp = (): HelpContent => ({
	purpose: m.help_waiver_purpose(),
	effects: m.help_waiver_effects()
});

export const fullInvoiceHelp = (): HelpContent => ({
	purpose: m.help_full_invoice_purpose(),
	effects: m.help_full_invoice_effects()
});

export const billingKindHelp = (): HelpContent => ({
	purpose: m.help_billing_kind_purpose(),
	effects: m.help_billing_effects()
});

export const billingNameHelp = (): HelpContent => ({
	purpose: m.help_billing_name_purpose(),
	effects: m.help_billing_effects()
});

export const taxIdHelp = (): HelpContent => ({
	purpose: m.help_tax_id_purpose(),
	example: m.help_tax_id_example(),
	effects: m.help_billing_effects()
});

export const addressHelp = (): HelpContent => ({
	purpose: m.help_address_purpose(),
	example: m.help_address_example(),
	effects: m.help_billing_effects()
});

export const postalCodeHelp = (): HelpContent => ({
	purpose: m.help_postal_code_purpose(),
	effects: m.help_billing_effects()
});

export const cityHelp = (): HelpContent => ({
	purpose: m.help_city_purpose(),
	effects: m.help_billing_effects()
});

export const countryHelp = (): HelpContent => ({
	purpose: m.help_country_purpose(),
	example: m.help_country_example(),
	effects: m.help_billing_effects()
});

export const paymentHelp = (): HelpContent => ({
	purpose: m.help_payment_purpose()
});
