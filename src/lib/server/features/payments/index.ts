// API pública de `payments` (ARCHITECTURE.md §4). Las rutas solo importan este fichero. Las aristas permitidas son
// `apps`, `audit`, `credits`, `invoicing`, `accounts` y `legal`: `payments` no escribe en sus tablas.
export { seedPayments } from './seed';
export {
	createPaymentsService,
	type PaymentExport,
	type PaymentFactRow,
	type PaymentsDeps,
	type PaymentsService,
	type PurchaseInput,
	type PurchaseOutcome,
	type PurchaseView,
	type RefundOutcome,
	type SalePack
} from './service';
export { PAYMENTS_LOG_EVENTS, type PaymentsLogFields } from './events';

// Paquetes para la administración, solo lectura (W38; T309).
export { listPacksForAdmin, type AdminPackRow } from './admin-packs';

// Pagos de una cuenta para su ficha de administración (W35; T306). Solo lectura.
export { paymentsForAdmin, type AdminPaymentRow } from './admin-payments';

// Nombre de los paquetes por idioma (spec 007, lote 5).
export { packTranslationsOf, updatePackTranslations } from './translations';
