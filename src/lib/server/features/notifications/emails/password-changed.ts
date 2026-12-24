// Aviso de seguridad tras un cambio de contraseña (BE-FR-05): sin enlace, con el soporte por si no fue el usuario.
import * as m from '$lib/paraglide/messages.js';
import { renderLayout, type EmailContent } from './layout';
import { messageLocaleOf } from '$lib/server/shared/locales';
import type { Locale } from '$lib/shared/locale';

export interface PasswordChangedEmailInput {
	readonly locale: Locale;
	readonly supportEmail: string;
}

export function passwordChangedEmail(input: PasswordChangedEmailInput): EmailContent {
	const options = { locale: messageLocaleOf(input.locale) };
	return renderLayout({
		locale: input.locale,
		subject: m.notifications_password_changed_subject({}, options),
		lead: m.notifications_password_changed_body({}, options),
		appName: null,
		supportEmail: input.supportEmail
	});
}
