// Email de recuperación de contraseña (BE-FR-05, W13). Caduca en 1 hora y sirve una sola vez.
import * as m from '$lib/paraglide/messages.js';
import { renderLayout, type EmailContent } from './layout';
import { messageLocaleOf } from '$lib/server/shared/locales';
import type { Locale } from '$lib/shared/locale';

export interface PasswordResetEmailInput {
	readonly locale: Locale;
	readonly link: string;
	readonly supportEmail: string;
}

export function passwordResetEmail(input: PasswordResetEmailInput): EmailContent {
	const options = { locale: messageLocaleOf(input.locale) };
	return renderLayout({
		locale: input.locale,
		subject: m.notifications_reset_subject({}, options),
		lead: m.notifications_reset_body({}, options),
		action: {
			label: m.notifications_reset_action({}, options),
			url: input.link,
			fallback: m.notifications_reset_fallback({}, options)
		},
		appName: null,
		supportEmail: input.supportEmail
	});
}
