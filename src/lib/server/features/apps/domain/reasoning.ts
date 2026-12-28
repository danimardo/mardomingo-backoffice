// Esfuerzo de razonamiento que una operación pide al proveedor (BE-FR-77). Puro. `null` = no se envía nada y manda el valor por
// defecto del modelo. Son los niveles de OpenRouter; qué niveles admite cada modelo no se guarda en `model_cache`.
export const REASONING_EFFORTS = Object.freeze([
	'none',
	'minimal',
	'low',
	'medium',
	'high',
	'xhigh',
	'max'
] as const);
export type ReasoningEffort = (typeof REASONING_EFFORTS)[number];

/** Tipos de operación que llaman a un modelo de chat y por tanto admiten el ajuste. */
export const REASONING_OPERATION_KINDS = Object.freeze(['chat', 'image'] as const);

export function acceptsReasoningEffort(kind: string): boolean {
	return REASONING_OPERATION_KINDS.some((accepted) => accepted === kind);
}
