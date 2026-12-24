// Email de confirmación de un cambio de email (BE-FR-66/CA1; T266). Lo envía a la dirección NUEVA; el enlace caduca a las 24 h.
import * as m from '$lib/paraglide/messages.js';
import { renderLayout, type EmailContent } from './layout';
import { messageLocaleOf } from '$lib/server/shared/locales';
import type { Locale } from '$lib/shared/locale';

export interface EmailChangeVerifyInput {
	readonly locale: Locale;
	readonly link: string;
	readonly supportEmail: string;
}

export function emailChangeVerifyEmail(input: EmailChangeVerifyInput): EmailContent {
	const options = { locale: messageLocaleOf(input.locale) };
	return renderLayout({
		locale: input.locale,
		subject: m.notifications_email_change_subject({}, options),
		lead: m.notifications_email_change_body({}, options),
		action: {
			label: m.notifications_email_change_action({}, options),
			url: input.link,
			fallback: m.notifications_email_change_fallback({}, options)
		},
		appName: null,
		supportEmail: input.supportEmail
	});
}
