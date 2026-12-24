// Email de verificación del alta (BE-FR-02, W09). El enlace lo construye `accounts` con su ruta propia y su token.
import * as m from '$lib/paraglide/messages.js';
import { renderLayout, type EmailContent } from './layout';
import { messageLocaleOf } from '$lib/server/shared/locales';
import type { Locale } from '$lib/shared/locale';

export interface VerificationEmailInput {
	readonly locale: Locale;
	readonly link: string;
	readonly appName: string | null;
	readonly supportEmail: string;
}

export function verificationEmail(input: VerificationEmailInput): EmailContent {
	const options = { locale: messageLocaleOf(input.locale) };
	return renderLayout({
		locale: input.locale,
		subject: m.notifications_verification_subject({}, options),
		lead: m.notifications_verification_body({}, options),
		action: {
			label: m.notifications_verification_action({}, options),
			url: input.link,
			fallback: m.notifications_verification_fallback({}, options)
		},
		appName: input.appName,
		supportEmail: input.supportEmail
	});
}
