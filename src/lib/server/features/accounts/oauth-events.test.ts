// Eventos del login por navegador (spec 003, T011; OA-FR-13): solo llevan la app, el motivo o un recuento. El tipo no admite
// `code`, `state`, `code_verifier`, token ni `redirect_uri`, y el catálogo los declara todos.
import { describe, expect, expectTypeOf, it } from 'vitest';
import { ACCOUNTS_LOG_EVENTS, type AccountsLogFields } from './events';

const OAUTH_EVENTS = [
	'accounts.oauth.authorize_started',
	'accounts.oauth.authorize_rejected',
	'accounts.oauth.approved',
	'accounts.oauth.denied',
	'accounts.oauth.token_issued',
	'accounts.oauth.token_rejected',
	'accounts.oauth.code_replayed'
] as const;

describe('eventos accounts.oauth.*', () => {
	it('están en el catálogo con un mensaje fijo', () => {
		for (const code of OAUTH_EVENTS) {
			expect(ACCOUNTS_LOG_EVENTS[code].msg.length).toBeGreaterThan(0);
		}
	});

	it('el tipo de campos no admite datos sensibles', () => {
		type Keys = keyof AccountsLogFields[(typeof OAUTH_EVENTS)[number]];
		expectTypeOf<
			Extract<Keys, 'code' | 'state' | 'code_verifier' | 'token' | 'redirect_uri'>
		>().toBeNever();
		expectTypeOf<Extract<Keys, 'redirectUri' | 'codeVerifier' | 'verifier'>>().toBeNever();
	});

	it('un campo sensible no compila en un evento', () => {
		// @ts-expect-error `code` no es un campo permitido de `accounts.oauth.approved`
		const bad: AccountsLogFields['accounts.oauth.approved'] = { appId: 'app_x', code: 'abc' };
		expect(bad.appId).toBe('app_x');
	});
});
