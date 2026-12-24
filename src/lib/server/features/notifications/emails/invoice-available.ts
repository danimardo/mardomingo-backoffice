// Aviso «Factura disponible» (Historias 5.13; T328). La plantilla existe, pero en la v4 no se envía: no hay cobros reales con
// factura emitida por el proveedor. Sin enlace: la factura se consulta en el panel.
import * as m from '$lib/paraglide/messages.js';
import { renderLayout, type EmailContent } from './layout';
import { messageLocaleOf } from '$lib/server/shared/locales';
import type { Locale } from '$lib/shared/locale';

export interface InvoiceAvailableInput {
	readonly locale: Locale;
	readonly supportEmail: string;
}

export function invoiceAvailableEmail(input: InvoiceAvailableInput): EmailContent {
	const options = { locale: messageLocaleOf(input.locale) };
	return renderLayout({
		locale: input.locale,
		subject: m.notifications_invoice_available_subject({}, options),
		lead: m.notifications_invoice_available_body({}, options),
		appName: null,
		supportEmail: input.supportEmail
	});
}
