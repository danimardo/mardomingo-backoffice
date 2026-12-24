// Email de invitación (spec 009; IN-FR-009, 010). El enlace lo construye `accounts`. El mensaje del administrador es texto
// plano: en el HTML va escapado y en el texto cada línea va citada, así que nunca se confunde con el resto del correo.
import * as m from '$lib/paraglide/messages.js';
import { creditsPluralCount, formatCredits } from '$lib/format/credits';
import { formatTagOf } from '$lib/shared/locale';
import { MICRO_PER_CREDIT } from '$lib/shared/money';
import { renderLayout, type EmailContent } from './layout';
import { messageLocaleOf } from '$lib/server/shared/locales';
import type { Locale } from '$lib/shared/locale';

export interface InvitationEmailInput {
	readonly locale: Locale;
	readonly link: string;
	/** Créditos enteros de regalo; con 0 el correo no habla de saldo. */
	readonly credits: number;
	/** Días de caducidad del saldo desde la aceptación; `null`, sin caducidad. */
	readonly expiryDays: number | null;
	readonly message: string | null;
	readonly privacyUrl: string;
	readonly supportEmail: string;
}

function giftParagraphs(input: InvitationEmailInput): string[] {
	const options = { locale: messageLocaleOf(input.locale) };
	if (input.credits === 0) return [];
	const micro = input.credits * MICRO_PER_CREDIT;
	const credits = formatCredits(micro, formatTagOf(input.locale));
	return [
		m.notifications_invitation_gift({ count: creditsPluralCount(micro), credits }, options),
		input.expiryDays === null
			? m.notifications_invitation_no_expiry({}, options)
			: m.notifications_invitation_expiry({ days: String(input.expiryDays) }, options)
	];
}

export function invitationEmail(input: InvitationEmailInput): EmailContent {
	const options = { locale: messageLocaleOf(input.locale) };
	return renderLayout({
		locale: input.locale,
		subject: m.notifications_invitation_subject({}, options),
		lead: m.notifications_invitation_body({}, options),
		paragraphs: [...giftParagraphs(input), m.notifications_invitation_validity({}, options)],
		...(input.message === null
			? {}
			: {
					quote: {
						label: m.notifications_invitation_message_label({}, options),
						text: input.message
					}
				}),
		action: {
			label: m.notifications_invitation_action({}, options),
			url: input.link,
			fallback: m.notifications_invitation_fallback({}, options)
		},
		closing: [m.notifications_invitation_privacy({ url: input.privacyUrl }, options)],
		appName: null,
		supportEmail: input.supportEmail
	});
}
