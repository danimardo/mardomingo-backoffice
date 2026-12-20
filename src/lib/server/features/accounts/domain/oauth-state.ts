// Estados de una solicitud de autorización (spec 003, OA-FR-06, OA-FR-08; data-model.md). Función pura con reloj inyectado.

export const OAUTH_STATUSES = Object.freeze([
	'pending',
	'approved',
	'denied',
	'redeemed',
	'revoked'
] as const);
export type OAuthStatus = (typeof OAUTH_STATUSES)[number];

/** Vigencia de la solicitud y del código (OA-FR-06, OA-FR-07) y antigüedad de la purga (OA-FR-13). */
export const REQUEST_TTL_MS = 10 * 60 * 1000;
export const CODE_TTL_MS = 60 * 1000;
export const PURGE_AFTER_MS = 24 * 60 * 60 * 1000;

const TRANSITIONS: Readonly<Record<OAuthStatus, readonly OAuthStatus[]>> = Object.freeze({
	pending: Object.freeze(['approved', 'denied'] as const),
	approved: Object.freeze(['redeemed', 'revoked'] as const),
	denied: Object.freeze([] as const),
	redeemed: Object.freeze(['revoked'] as const),
	revoked: Object.freeze([] as const)
});

export function canTransition(from: OAuthStatus, to: OAuthStatus): boolean {
	return TRANSITIONS[from].includes(to);
}

export interface RequestClock {
	readonly status: OAuthStatus;
	readonly expiresAt: number;
	readonly codeExpiresAt: number | null;
}

/** ¿Se puede aprobar o cancelar todavía? Solo `pending` y dentro de sus 10 minutos. */
export function isDecidable(request: RequestClock, now: number): boolean {
	return request.status === 'pending' && now < request.expiresAt;
}

/** ¿Se puede canjear el código? Solo `approved` y dentro de sus 60 segundos. */
export function isRedeemable(request: RequestClock, now: number): boolean {
	return (
		request.status === 'approved' && request.codeExpiresAt !== null && now < request.codeExpiresAt
	);
}
