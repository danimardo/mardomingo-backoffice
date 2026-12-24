// Aviso a la dirección ANTERIOR cuando el cambio de email se aplica (BE-FR-66/CA3; T266). Sin enlace, con el soporte.
import * as m from '$lib/paraglide/messages.js';
import { renderLayout, type EmailContent } from './layout';
import { messageLocaleOf } from '$lib/server/shared/locales';
import type { Locale } from '$lib/shared/locale';

export interface EmailChangedNoticeInput {
	readonly locale: Locale;
	readonly supportEmail: string;
}

export function emailChangedNoticeEmail(input: EmailChangedNoticeInput): EmailContent {
	const options = { locale: messageLocaleOf(input.locale) };
	return renderLayout({
		locale: input.locale,
		subject: m.notifications_email_changed_subject({}, options),
		lead: m.notifications_email_changed_body({}, options),
		appName: null,
		supportEmail: input.supportEmail
	});
}
