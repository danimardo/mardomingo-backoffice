// Textos de los estados y tipos que la base guarda en inglés, compartidos por el panel y la ficha de usuario.
import * as m from '$lib/paraglide/messages.js';

const MOVEMENT_TYPES: Readonly<Record<string, () => string>> = Object.freeze({
	welcome: m.movement_type_welcome,
	purchase: m.movement_type_purchase,
	usage: m.movement_type_usage,
	adjustment: m.movement_type_adjustment,
	gift: m.movement_type_gift,
	expiry: m.movement_type_expiry,
	refund: m.movement_type_refund,
	chargeback: m.movement_type_chargeback,
	debt_settlement: m.movement_type_debt_settlement,
	forfeit: m.movement_type_forfeit
});

const CONSUMPTION_STATUSES: Readonly<Record<string, () => string>> = Object.freeze({
	ok: m.consumption_status_ok,
	provider_error: m.consumption_status_provider_error,
	cancelled: m.consumption_status_cancelled,
	undelivered: m.consumption_status_undelivered,
	interrupted: m.consumption_status_interrupted,
	rejected: m.consumption_status_rejected,
	in_progress: m.consumption_status_in_progress
});

const PAYMENT_STATUSES: Readonly<Record<string, () => string>> = Object.freeze({
	pending: m.payment_status_pending,
	completed: m.payment_status_completed,
	refunded: m.payment_status_refunded,
	partially_refunded: m.payment_status_partially_refunded,
	chargeback: m.payment_status_chargeback
});

const INVOICE_KINDS: Readonly<Record<string, () => string>> = Object.freeze({
	simplified: m.invoices_kind_simplified,
	full: m.invoices_kind_full,
	corrective: m.invoices_kind_corrective
});

const BUCKET_KINDS: Readonly<Record<string, () => string>> = Object.freeze({
	free: m.panel_bucket_free,
	paid: m.panel_bucket_paid
});

/** Un valor sin texto propio se muestra tal cual: es preferible a etiquetarlo como otra cosa. */
function labelOf(labels: Readonly<Record<string, () => string>>, value: string): string {
	return Object.hasOwn(labels, value) ? (labels[value]?.() ?? value) : value;
}

export const movementTypeLabel = (type: string): string => labelOf(MOVEMENT_TYPES, type);
export const paymentStatusLabel = (status: string): string => labelOf(PAYMENT_STATUSES, status);
export const invoiceKindLabel = (kind: string): string => labelOf(INVOICE_KINDS, kind);
export const bucketKindLabel = (kind: string): string => labelOf(BUCKET_KINDS, kind);
// El origen de una bolsa usa los mismos nombres que el tipo de movimiento que la crea.
export const bucketSourceLabel = (source: string): string => labelOf(MOVEMENT_TYPES, source);
export const consumptionStatusLabel = (status: string): string =>
	Object.hasOwn(CONSUMPTION_STATUSES, status)
		? labelOf(CONSUMPTION_STATUSES, status)
		: m.consumption_status_unknown();
