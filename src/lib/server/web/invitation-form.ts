// Lectura del formulario de invitación de administración (spec 009; contracts/web-routes.md). Pura: devuelve los datos listos
// para `accounts` o, por campo, el código del error; el texto lo pone la página.
import {
	EXPIRY_DAYS_MAX,
	INVITATION_CREDITS_MAX,
	invitationReasonIssueOf,
	messageIssueOf
} from '$lib/server/features/accounts';
import { isLocale } from '$lib/shared/locale';

export interface InvitationFormData {
	readonly email: string;
	readonly credits: number;
	/** `null`: saldo sin caducidad. */
	readonly expiryDays: number | null;
	readonly message: string | null;
	readonly noDailyCap: boolean;
	readonly reason: string;
	/** Idioma del correo y de la cuenta; español si el formulario no lo ofrece. */
	readonly locale: string;
}

/** Valores tal como llegaron, para repintar el formulario. */
export interface InvitationFormValues {
	readonly correo: string;
	readonly creditos: string;
	readonly caducidad: string;
	readonly dias: string;
	readonly mensaje: string;
	readonly sinTope: string;
	readonly motivo: string;
	readonly idioma: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function textOf(form: FormData, key: string): string {
	const value = form.get(key);
	// Los navegadores envían los saltos de línea como CRLF: se cuentan como uno solo.
	return typeof value === 'string' ? value.replaceAll('\r\n', '\n') : '';
}

export function invitationFormValues(form: FormData): InvitationFormValues {
	return {
		correo: textOf(form, 'correo'),
		creditos: textOf(form, 'creditos'),
		caducidad: textOf(form, 'caducidad') === 'sin' ? 'sin' : 'dias',
		dias: textOf(form, 'dias'),
		mensaje: textOf(form, 'mensaje'),
		sinTope: textOf(form, 'sinTope') === 'true' ? 'true' : '',
		motivo: textOf(form, 'motivo'),
		idioma: textOf(form, 'idioma') || 'es'
	};
}

const wholeNumber = (text: string): number =>
	/^\d+$/.test(text.trim()) ? Number(text.trim()) : Number.NaN;

export function parseInvitationForm(
	values: InvitationFormValues
):
	| { readonly ok: true; readonly data: InvitationFormData }
	| { readonly ok: false; readonly errors: Readonly<Record<string, string>> } {
	const errors: Record<string, string> = {};
	const email = values.correo.trim().toLowerCase();
	if (email === '') errors.correo = 'validation_required';
	else if (email.length > 254 || !EMAIL_PATTERN.test(email)) errors.correo = 'validation_invalid';

	const credits = wholeNumber(values.creditos);
	if (!(credits <= INVITATION_CREDITS_MAX)) errors.creditos = 'credits_invalid';

	let expiryDays: number | null = null;
	if (values.caducidad === 'dias') {
		expiryDays = wholeNumber(values.dias);
		if (!(expiryDays >= 1 && expiryDays <= EXPIRY_DAYS_MAX)) errors.dias = 'days_invalid';
	}

	const message = values.mensaje.trim();
	const messageIssue = messageIssueOf(message);
	if (messageIssue !== null)
		errors.mensaje = messageIssue === 'too_long' ? 'message_too_long' : 'validation_invalid';

	const reasonIssue = invitationReasonIssueOf(values.motivo);
	if (reasonIssue !== null) errors.motivo = reasonIssue;

	if (!isLocale(values.idioma)) errors.idioma = 'validation_invalid';

	if (Object.keys(errors).length > 0) return { ok: false, errors };
	return {
		ok: true,
		data: {
			email,
			credits,
			expiryDays,
			message: message === '' ? null : message,
			noDailyCap: values.sinTope === 'true',
			reason: values.motivo.trim(),
			locale: values.idioma
		}
	};
}
