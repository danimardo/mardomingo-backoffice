import { describe, expect, it } from 'vitest';
import { challengeOf, isValidChallenge, isValidVerifier, matches } from './pkce';

// RFC 7636, Apéndice B.
const VERIFIER = 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk';
const CHALLENGE = 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM';

describe('PKCE S256 (RFC 7636)', () => {
	it('reproduce el vector del Apéndice B', () => {
		expect(challengeOf(VERIFIER)).toBe(CHALLENGE);
		expect(matches(CHALLENGE, VERIFIER)).toBe(true);
	});

	it('rechaza un verificador que no corresponde', () => {
		expect(matches(CHALLENGE, 'a'.repeat(43))).toBe(false);
		expect(matches(CHALLENGE, VERIFIER.slice(0, -1) + 'A')).toBe(false);
	});

	it('valida la longitud del verificador (42, 43, 128 y 129)', () => {
		expect(isValidVerifier('a'.repeat(42))).toBe(false);
		expect(isValidVerifier('a'.repeat(43))).toBe(true);
		expect(isValidVerifier('a'.repeat(128))).toBe(true);
		expect(isValidVerifier('a'.repeat(129))).toBe(false);
	});

	it('rechaza caracteres no permitidos en el verificador', () => {
		expect(isValidVerifier('a'.repeat(42) + ' ')).toBe(false);
		expect(isValidVerifier('a'.repeat(42) + '+')).toBe(false);
		expect(isValidVerifier('a'.repeat(42) + '=')).toBe(false);
		expect(matches(CHALLENGE, VERIFIER + '=')).toBe(false);
	});

	it('el desafío son 43 caracteres base64url; «plain» no se admite', () => {
		expect(isValidChallenge(CHALLENGE)).toBe(true);
		expect(isValidChallenge(CHALLENGE + 'A')).toBe(false);
		expect(isValidChallenge(CHALLENGE.slice(0, 42))).toBe(false);
		expect(isValidChallenge(CHALLENGE.slice(0, 42) + '+')).toBe(false);
		// Con `plain` el desafío sería el propio verificador: no puede coincidir con su S256.
		expect(matches(VERIFIER, VERIFIER)).toBe(false);
	});
});
