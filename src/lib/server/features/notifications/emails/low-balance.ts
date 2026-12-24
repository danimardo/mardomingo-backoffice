// Aviso de saldo bajo (BE-FR-49.7): un correo al cruzar el umbral hacia abajo. Sin enlace; el saldo se mira en el panel.
import * as m from '$lib/paraglide/messages.js';
import { renderLayout, type EmailContent } from './layout';
import { messageLocaleOf } from '$lib/server/shared/locales';
import type { Locale } from '$lib/shared/locale';

export interface LowBalanceEmailInput {
	readonly locale: Locale;
	readonly supportEmail: string;
}

export function lowBalanceEmail(input: LowBalanceEmailInput): EmailContent {
	const options = { locale: messageLocaleOf(input.locale) };
	return renderLayout({
		locale: input.locale,
		subject: m.notifications_low_balance_subject({}, options),
		lead: m.notifications_low_balance_body({}, options),
		appName: null,
		supportEmail: input.supportEmail
	});
}
