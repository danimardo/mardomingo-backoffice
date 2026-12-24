// Catálogo de eventos de la funcionalidad `payments` (T236). Los campos llevan motivos y referencias internas, nunca importes,
// emails ni datos fiscales (Historias 15.19).
import type { LogEventMeta } from '$lib/server/logging/events';

export interface PaymentsLogFields {
	'payments.purchase.completed': Record<string, never>;
	'payments.purchase.duplicate': Record<string, never>;
	'payments.purchase.failed': { reason: 'provider_unavailable' };
	'payments.webhook.duplicate': Record<string, never>;
	'payments.webhook.rejected': { reason: 'not_completed' };
	'payments.refund.applied': Record<string, never>;
	'payments.refund.rejected': {
		reason:
			| 'amount_not_positive'
			| 'amount_exceeds_paid'
			| 'amount_not_allowed'
			| 'credits_negative'
			| 'nothing_to_refund'
			| 'not_completed'
			| 'in_progress'
			| 'credits_exceed_bucket'
			| 'no_purchase_bucket';
	};
	'payments.refund.repeated': Record<string, never>;
	// `err` solo si `correctPayment` lanzó (C-12): sin él no se distingue un proveedor caído de un fallo de programación.
	'payments.refund.corrective_pending':
		{ reason: 'error'; err: unknown } | { reason: 'rejected' | 'skipped' };
	'payments.chargeback.applied': Record<string, never>;
	'payments.translations.corrupt': Record<string, never>;
}

export const PAYMENTS_LOG_EVENTS = Object.freeze({
	'payments.purchase.completed': { level: 'info', msg: 'Compra completada y acreditada' },
	'payments.purchase.duplicate': {
		level: 'info',
		msg: 'Intento de compra repetido: no se acredita de nuevo'
	},
	'payments.purchase.failed': {
		level: 'warn',
		msg: 'Compra no iniciada: el proveedor no respondió'
	},
	'payments.webhook.duplicate': {
		level: 'info',
		msg: 'Evento de pago repetido: no se aplica otra vez'
	},
	'payments.webhook.rejected': {
		level: 'warn',
		msg: 'Contracargo sobre una compra no acreditada: no se aplica'
	},
	'payments.refund.applied': { level: 'info', msg: 'Reembolso aplicado' },
	'payments.refund.rejected': { level: 'info', msg: 'Reembolso rechazado' },
	'payments.refund.repeated': {
		level: 'info',
		msg: 'Reembolso repetido (mismo formulario): no se aplica otra vez'
	},
	'payments.refund.corrective_pending': {
		level: 'warn',
		msg: 'Reembolso aplicado sin rectificativa emitida: se reintenta solo al reenviar la misma petición'
	},
	'payments.chargeback.applied': { level: 'warn', msg: 'Contracargo aplicado: cuenta bloqueada' },
	'payments.translations.corrupt': {
		level: 'error',
		msg: 'Traducciones de un paquete no válidas al leer'
	}
} as const satisfies Record<keyof PaymentsLogFields, LogEventMeta>);
