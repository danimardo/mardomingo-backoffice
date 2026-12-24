// Aviso de caducidad del saldo gratuito (BE-FR-16, FR-026; T330): un correo unos días antes de que caduque una bolsa gratuita con
// saldo. Sin enlace: el saldo y su fecha se miran en el panel. Los días son un número entero, no datos personales.
import * as m from '$lib/paraglide/messages.js';
import { renderLayout, type EmailContent } from './layout';
import { messageLocaleOf } from '$lib/server/shared/locales';
import type { Locale } from '$lib/shared/locale';

export interface FreeExpiryWarningInput {
	readonly locale: Locale;
	readonly days: number;
	readonly supportEmail: string;
}

export function freeExpiryWarningEmail(input: FreeExpiryWarningInput): EmailContent {
	const options = { locale: messageLocaleOf(input.locale) };
	return renderLayout({
		locale: input.locale,
		subject: m.notifications_free_expiry_subject({}, options),
		lead: m.notifications_free_expiry_body({ days: String(input.days) }, options),
		appName: null,
		supportEmail: input.supportEmail
	});
}
