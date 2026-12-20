// Rechazo de contenido por moderación del proveedor (spec 002, LV-FR-07; B-10; research D-02). Puro.
// Un cliente que reintenta un fragmento que el proveedor rechazará siempre pierde tiempo: necesita distinguirlo de un
// proveedor caído. Decisión del propietario pendiente; hasta que la tome vale la alternativa que no cambia nada para los
// clientes actuales: `PROVIDER_ERROR` (502) con `details.retryable = false`. Cambiar la constante a `'new-code'` emite
// `CONTENT_REJECTED` (422), un cambio de contrato que exige enmendar BE-FR-82 y la documentación de la API.

export type ContentRejectionMode = 'retryable-false' | 'new-code';

export const CONTENT_REJECTION_MODE: ContentRejectionMode = 'retryable-false';

export interface ContentRejection {
	readonly code: 'PROVIDER_ERROR' | 'CONTENT_REJECTED';
	readonly details: Readonly<Record<string, unknown>>;
}

/** Error con el que se responde a una moderación. Nunca nombra al proveedor ni al modelo. */
export function contentRejectionOf(
	mode: ContentRejectionMode = CONTENT_REJECTION_MODE
): ContentRejection {
	return mode === 'new-code'
		? { code: 'CONTENT_REJECTED', details: {} }
		: { code: 'PROVIDER_ERROR', details: { retryable: false } };
}
