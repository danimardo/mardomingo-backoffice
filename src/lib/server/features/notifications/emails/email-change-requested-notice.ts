// Aviso a la dirección ACTUAL cuando se pide un cambio de email (BE-FR-66; C-15). Sin enlace ni la dirección nueva, con el soporte.
import * as m from '$lib/paraglide/messages.js';
import { renderLayout, type EmailContent } from './layout';
import { messageLocaleOf } from '$lib/server/shared/locales';
import type { Locale } from '$lib/shared/locale';

export interface EmailChangeRequestedNoticeInput {
	readonly locale: Locale;
	readonly supportEmail: string;
}

export function emailChangeRequestedNoticeEmail(
	input: EmailChangeRequestedNoticeInput
): EmailContent {
	const options = { locale: messageLocaleOf(input.locale) };
	return renderLayout({
		locale: input.locale,
		subject: m.notifications_email_change_requested_subject({}, options),
		lead: m.notifications_email_change_requested_body({}, options),
		appName: null,
		supportEmail: input.supportEmail
	});
}
