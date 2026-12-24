// Aviso de una versión legal informativa (BE-FR-70, decisión del propietario: correo a todos y aviso en el panel). Sin enlace: la
// persona entra en su panel para leer el documento.
import * as m from '$lib/paraglide/messages.js';
import { renderLayout, type EmailContent } from './layout';
import { messageLocaleOf } from '$lib/server/shared/locales';
import type { Locale } from '$lib/shared/locale';

export interface LegalUpdateEmailInput {
	readonly locale: Locale;
	readonly supportEmail: string;
}

export function legalUpdateEmail(input: LegalUpdateEmailInput): EmailContent {
	const options = { locale: messageLocaleOf(input.locale) };
	return renderLayout({
		locale: input.locale,
		subject: m.notifications_legal_update_subject({}, options),
		lead: m.notifications_legal_update_body({}, options),
		appName: null,
		supportEmail: input.supportEmail
	});
}
