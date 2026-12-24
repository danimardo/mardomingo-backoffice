// Aviso de borrado por inactividad (BE-FR-86; T296): la cuenta lleva años sin actividad y se borrará pasado el plazo si no
// vuelve a entrar. El botón lleva al inicio de sesión: entrar es la actividad que cancela el borrado.
import * as m from '$lib/paraglide/messages.js';
import { renderLayout, type EmailContent } from './layout';
import { messageLocaleOf } from '$lib/server/shared/locales';
import type { Locale } from '$lib/shared/locale';

export interface InactivityNoticeEmailInput {
	readonly locale: Locale;
	readonly link: string;
	readonly years: number;
	readonly noticeDays: number;
	readonly supportEmail: string;
}

export function inactivityNoticeEmail(input: InactivityNoticeEmailInput): EmailContent {
	const options = { locale: messageLocaleOf(input.locale) };
	return renderLayout({
		locale: input.locale,
		subject: m.notifications_inactivity_subject({}, options),
		lead: m.notifications_inactivity_body(
			{
				years: String(input.years),
				days: String(input.noticeDays)
			},
			options
		),
		action: {
			label: m.notifications_inactivity_action({}, options),
			url: input.link,
			fallback: m.notifications_inactivity_fallback({}, options)
		},
		appName: null,
		supportEmail: input.supportEmail
	});
}
