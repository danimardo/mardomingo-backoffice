// PKCE con S256 (RFC 7636; spec 003, OA-FR-02, OA-FR-08). Funciones sin estado sobre `node:crypto` (por eso no viven en `domain/`,
// que no admite I/O ni entorno); el método `plain` no existe.
import { createHash, timingSafeEqual } from 'node:crypto';

const VERIFIER = /^[A-Za-z0-9._~-]{43,128}$/;
const CHALLENGE = /^[A-Za-z0-9_-]{43}$/;

export function isValidVerifier(value: string): boolean {
	return VERIFIER.test(value);
}

export function isValidChallenge(value: string): boolean {
	return CHALLENGE.test(value);
}

/** `base64url(SHA-256(verificador))` sin relleno. */
export function challengeOf(verifier: string): string {
	return createHash('sha256').update(verifier, 'ascii').digest('base64url');
}

/** ¿El verificador corresponde al desafío? Comparación en tiempo constante; un verificador mal formado no coincide. */
export function matches(challenge: string, verifier: string): boolean {
	if (!isValidVerifier(verifier) || !isValidChallenge(challenge)) return false;
	const expected = Buffer.from(challenge, 'utf8');
	const actual = Buffer.from(challengeOf(verifier), 'utf8');
	return expected.length === actual.length && timingSafeEqual(expected, actual);
}
