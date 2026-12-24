// Aviso al administrador (Historias 5.13; SC-019; T151). Un único modelo para todas las alertas: el texto sale del tipo
// de alerta y el detalle (días, modelo o día) va en una sola variable, nunca datos de usuario.
import * as m from '$lib/paraglide/messages.js';
import { renderLayout, type EmailContent } from './layout';
import { messageLocaleOf } from '$lib/server/shared/locales';

/** Los avisos al administrador salen siempre en español (ID-FR-015). */
const ES = Object.freeze({ locale: messageLocaleOf('es') });

export type AdminAlertKind =
	| 'fx_stale'
	| 'model_retired'
	| 'model_price'
	| 'flagged_threshold'
	| 'global_brake'
	| 'ledger_mismatch'
	| 'openrouter_balance_low'
	| 'mistral_billing_error';

export interface AdminAlertInput {
	readonly kind: AdminAlertKind;
	/** Días sin actualizar, modelo afectado o día del umbral. */
	readonly detail: string;
	readonly supportEmail: string;
}

export function adminAlertEmail(input: AdminAlertInput): EmailContent {
	const text = textOf(input.kind, input.detail);
	return renderLayout({
		locale: 'es',
		subject: text.subject,
		lead: text.body,
		appName: null,
		supportEmail: input.supportEmail
	});
}

function textOf(
	kind: AdminAlertKind,
	detail: string
): { readonly subject: string; readonly body: string } {
	switch (kind) {
		case 'fx_stale':
			return {
				subject: m.notifications_alert_fx_stale_subject({}, ES),
				body: m.notifications_alert_fx_stale_body({ detail }, ES)
			};
		case 'model_retired':
			return {
				subject: m.notifications_alert_model_retired_subject({}, ES),
				body: m.notifications_alert_model_retired_body({ detail }, ES)
			};
		case 'model_price':
			return {
				subject: m.notifications_alert_model_price_subject({}, ES),
				body: m.notifications_alert_model_price_body({ detail }, ES)
			};
		case 'flagged_threshold':
			return {
				subject: m.notifications_alert_flagged_subject({}, ES),
				body: m.notifications_alert_flagged_body({ detail }, ES)
			};
		case 'global_brake':
			return {
				subject: m.notifications_alert_global_brake_subject({}, ES),
				body: m.notifications_alert_global_brake_body({ detail }, ES)
			};
		case 'ledger_mismatch':
			return {
				subject: m.notifications_alert_ledger_subject({}, ES),
				body: m.notifications_alert_ledger_body({ detail }, ES)
			};
		case 'openrouter_balance_low':
			return {
				subject: m.notifications_alert_openrouter_balance_subject({}, ES),
				body: m.notifications_alert_openrouter_balance_body({ detail }, ES)
			};
		case 'mistral_billing_error':
			return {
				subject: m.notifications_alert_mistral_billing_subject({}, ES),
				body: m.notifications_alert_mistral_billing_body({ detail }, ES)
			};
	}
}
