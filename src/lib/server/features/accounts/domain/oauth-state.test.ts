import { describe, expect, it } from 'vitest';
import {
	CODE_TTL_MS,
	OAUTH_STATUSES,
	REQUEST_TTL_MS,
	canTransition,
	isDecidable,
	isRedeemable,
	type OAuthStatus
} from './oauth-state';

const ALLOWED: ReadonlyArray<readonly [OAuthStatus, OAuthStatus]> = [
	['pending', 'approved'],
	['pending', 'denied'],
	['approved', 'redeemed'],
	['approved', 'revoked'],
	['redeemed', 'revoked']
];

describe('transiciones de la solicitud (OA-FR-06, OA-FR-08)', () => {
	it('solo existen las cinco transiciones del modelo', () => {
		for (const from of OAUTH_STATUSES) {
			for (const to of OAUTH_STATUSES) {
				const expected = ALLOWED.some(([a, b]) => a === from && b === to);
				expect(canTransition(from, to), `${from} → ${to}`).toBe(expected);
			}
		}
	});
});

describe('caducidad con reloj inyectado', () => {
	const created = 1_000_000;
	const request = {
		status: 'pending' as const,
		expiresAt: created + REQUEST_TTL_MS,
		codeExpiresAt: null
	};

	it('la solicitud se decide dentro de 10 minutos y no después', () => {
		expect(isDecidable(request, created + REQUEST_TTL_MS - 1)).toBe(true);
		expect(isDecidable(request, created + REQUEST_TTL_MS)).toBe(false);
		expect(isDecidable({ ...request, status: 'approved' }, created)).toBe(false);
	});

	it('el código se canjea dentro de 60 segundos y no después', () => {
		const approved = {
			status: 'approved' as const,
			expiresAt: created + REQUEST_TTL_MS,
			codeExpiresAt: created + CODE_TTL_MS
		};
		expect(isRedeemable(approved, created + CODE_TTL_MS - 1)).toBe(true);
		expect(isRedeemable(approved, created + 61_000)).toBe(false);
		expect(isRedeemable({ ...approved, status: 'redeemed' }, created)).toBe(false);
		expect(isRedeemable({ ...approved, codeExpiresAt: null }, created)).toBe(false);
	});
});
