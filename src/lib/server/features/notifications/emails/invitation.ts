// Email de invitación (spec 009; IN-FR-009, 010). El enlace lo construye `accounts`. El mensaje del administrador es texto
// plano: en el HTML va escapado y en el texto cada línea va citada, así que nunca se confunde con el resto del correo.
import * as m from '$lib/paraglide/messages.js';
import { creditsPluralCount, formatCredits } from '$lib/format/credits';
import { formatTagOf } from '$lib/shared/locale';
import { MICRO_PER_CREDIT } from '$lib/shared/money';
import { renderLayout, type EmailContent } from './layout';

export interface InvitationEmailInput {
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
	if (input.credits === 0) return [];
	const micro = input.credits * MICRO_PER_CREDIT;
	// Los correos salen en español hasta que la cuenta guarde su idioma (lote 4).
	const credits = formatCredits(micro, formatTagOf('es'));
	return [
		m.notifications_invitation_gift({ count: creditsPluralCount(micro), credits }),
		input.expiryDays === null
			? m.notifications_invitation_no_expiry()
			: m.notifications_invitation_expiry({ days: String(input.expiryDays) })
	];
}

export function invitationEmail(input: InvitationEmailInput): EmailContent {
	return renderLayout({
		subject: m.notifications_invitation_subject(),
		lead: m.notifications_invitation_body(),
		paragraphs: [...giftParagraphs(input), m.notifications_invitation_validity()],
		...(input.message === null
			? {}
			: { quote: { label: m.notifications_invitation_message_label(), text: input.message } }),
		action: {
			label: m.notifications_invitation_action(),
			url: input.link,
			fallback: m.notifications_invitation_fallback()
		},
		closing: [m.notifications_invitation_privacy({ url: input.privacyUrl })],
		appName: null,
		supportEmail: input.supportEmail
	});
}
