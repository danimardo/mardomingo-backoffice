// Oferta de la factura completa en la web (BE-FR-74, BE-FR-75). Oculta de momento por decisión del propietario (2026-12-31):
// ni el paso de compra, ni «Facturas», ni la lista de paquetes la ofrecen. Con `offered: true` vuelve a las tres.
export const FULL_INVOICE: { readonly offered: boolean } = Object.freeze({ offered: false });
