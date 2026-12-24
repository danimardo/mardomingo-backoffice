// Estados, plazos y validación de una invitación (IN-FR-002, 004, 005, 013, 024, 026; spec 009). Puro: el reloj llega por
// parámetro.
import { describe, expect, it } from 'vitest';
import {
	EXPIRY_DAYS_DEFAULT,
	INVITATION_LINK_TTL_MS,
	INVITATION_RETENTION_MS,
	MESSAGE_MAX_LENGTH,
	RESEND_MIN_INTERVAL_MS,
	blocksInvitation,
	creditsFitInvitation,
	expiryDaysFit,
	invitationReasonIssueOf,
	invitationStateOf,
	isLinkUsable,
	messageIssueOf,
	purgeDueOf,
	resendWaitMs
} from './invitation';

const DAY = 86_400_000;
const NOW = 1_800_000_000_000;

describe('plazos', () => {
	it('el enlace vale 7 días, los datos se conservan 30 y se reenvía como mucho una vez por minuto', () => {
		expect(INVITATION_LINK_TTL_MS).toBe(7 * DAY);
		expect(INVITATION_RETENTION_MS).toBe(30 * DAY);
		expect(RESEND_MIN_INTERVAL_MS).toBe(60_000);
		expect(EXPIRY_DAYS_DEFAULT).toBe(90);
	});
});

describe('invitationStateOf', () => {
	const base = { status: 'pending', sendStatus: 'sent', linkExpiresAt: NOW + 1 } as const;

	it('pendiente vigente y enviada es «pending»', () => {
		expect(invitationStateOf(base, NOW)).toBe('pending');
	});

	it('pendiente vigente sin envío confirmado es «send_failed»', () => {
		expect(invitationStateOf({ ...base, sendStatus: 'failed' }, NOW)).toBe('send_failed');
		expect(invitationStateOf({ ...base, sendStatus: 'sending' }, NOW)).toBe('send_failed');
	});

	it('el instante de caducidad del enlace ya cuenta como caducada', () => {
		expect(invitationStateOf({ ...base, linkExpiresAt: NOW }, NOW)).toBe('expired');
		expect(invitationStateOf({ ...base, sendStatus: 'failed', linkExpiresAt: NOW }, NOW)).toBe(
			'expired'
		);
	});

	it('los estados finales no dependen del reloj', () => {
		for (const status of ['expired', 'revoked', 'accepted'] as const) {
			expect(invitationStateOf({ ...base, status }, NOW)).toBe(status);
		}
	});
});

describe('isLinkUsable', () => {
	it('solo sirve una pendiente antes de que caduque su enlace', () => {
		expect(isLinkUsable({ status: 'pending', linkExpiresAt: NOW + 1 }, NOW)).toBe(true);
		expect(isLinkUsable({ status: 'pending', linkExpiresAt: NOW }, NOW)).toBe(false);
		expect(isLinkUsable({ status: 'revoked', linkExpiresAt: NOW + 1 }, NOW)).toBe(false);
		expect(isLinkUsable({ status: 'accepted', linkExpiresAt: NOW + 1 }, NOW)).toBe(false);
		expect(isLinkUsable({ status: 'expired', linkExpiresAt: NOW + 1 }, NOW)).toBe(false);
	});
});

describe('blocksInvitation (IN-FR-004)', () => {
	it('una cuenta verificada o bloqueada impide invitar; una sin verificar, borrada o inexistente, no', () => {
		const account = { emailVerified: false, banned: false, deleted: false };
		expect(blocksInvitation({ ...account, emailVerified: true })).toBe(true);
		expect(blocksInvitation({ ...account, banned: true })).toBe(true);
		expect(blocksInvitation(account)).toBe(false);
		expect(blocksInvitation({ emailVerified: true, banned: true, deleted: true })).toBe(false);
		expect(blocksInvitation(undefined)).toBe(false);
	});
});

describe('importe y caducidad (IN-FR-002)', () => {
	it('créditos enteros de 0 a 100.000', () => {
		for (const ok of [0, 1, 100_000]) expect(creditsFitInvitation(ok)).toBe(true);
		for (const bad of [-1, 100_001, 1.5, Number.NaN]) expect(creditsFitInvitation(bad)).toBe(false);
	});

	it('caducidad de 1 a 365 días o ninguna', () => {
		for (const ok of [1, 90, 365, null]) expect(expiryDaysFit(ok)).toBe(true);
		for (const bad of [0, 366, 1.5, -3]) expect(expiryDaysFit(bad)).toBe(false);
	});
});

describe('mensaje personal', () => {
	it('vacío vale; hasta 500 caracteres, con saltos de línea y tabuladores', () => {
		expect(messageIssueOf('')).toBeNull();
		expect(messageIssueOf('Hola,\r\n\tbienvenida')).toBeNull();
		expect(messageIssueOf('a'.repeat(MESSAGE_MAX_LENGTH))).toBeNull();
		expect(messageIssueOf('a'.repeat(MESSAGE_MAX_LENGTH + 1))).toBe('too_long');
	});

	it('rechaza otros caracteres de control', () => {
		for (const code of [0, 8, 11, 12, 27, 127, 0x85, 0x202e]) {
			expect(messageIssueOf(`a${String.fromCodePoint(code)}b`), String(code)).toBe('control');
		}
	});
});

describe('motivo (R-13): no admite direcciones de correo', () => {
	it('reutiliza la regla del motivo y rechaza una dirección', () => {
		expect(invitationReasonIssueOf('alta de prueba')).toBeNull();
		expect(invitationReasonIssueOf('   ')).toBe('validation_required');
		expect(invitationReasonIssueOf('a'.repeat(501))).toBe('reason_too_long');
		expect(invitationReasonIssueOf('para ana@ejemplo.es')).toBe('contains_email');
		expect(invitationReasonIssueOf('reunión a las 10 @ sala 2')).toBeNull();
	});
});

describe('resendWaitMs (IN-FR-013)', () => {
	it('lo que falta para el siguiente reenvío, nunca negativo', () => {
		expect(resendWaitMs(NOW, NOW)).toBe(60_000);
		expect(resendWaitMs(NOW, NOW + 59_000)).toBe(1_000);
		expect(resendWaitMs(NOW, NOW + 60_000)).toBe(0);
		expect(resendWaitMs(NOW, NOW + 90_000)).toBe(0);
	});
});

describe('purgeDueOf (IN-FR-026)', () => {
	const old = NOW - INVITATION_RETENTION_MS;

	it('a los 30 días de anular', () => {
		const row = { status: 'revoked', linkExpiresAt: NOW + DAY, resolvedAt: old } as const;
		expect(purgeDueOf(row, NOW)).toBe(true);
		expect(purgeDueOf({ ...row, resolvedAt: old + 1 }, NOW)).toBe(false);
		expect(purgeDueOf({ ...row, resolvedAt: null }, NOW)).toBe(false);
	});

	it('a los 30 días de caducar el enlace, se haya marcado ya como caducada o no', () => {
		for (const status of ['expired', 'pending'] as const) {
			expect(purgeDueOf({ status, linkExpiresAt: old, resolvedAt: null }, NOW)).toBe(true);
			expect(purgeDueOf({ status, linkExpiresAt: old + 1, resolvedAt: null }, NOW)).toBe(false);
		}
	});

	it('una aceptada ya se vació al aceptar', () => {
		expect(purgeDueOf({ status: 'accepted', linkExpiresAt: old, resolvedAt: old }, NOW)).toBe(
			false
		);
	});
});

describe('mensaje personal: límites de los rangos prohibidos', () => {
	const withCode = (code: number) => messageIssueOf(`hola${String.fromCharCode(code)}`);

	it('rechaza los controles y los cambios de dirección del texto', () => {
		for (const code of [0, 31, 127, 159, 0x202a, 0x202e, 0x2066, 0x2069])
			expect(withCode(code)).toBe('control');
	});

	it('admite los caracteres que quedan justo fuera de cada rango', () => {
		for (const code of [9, 10, 13, 32, 126, 160, 0x2029, 0x202f, 0x2065, 0x206a])
			expect(withCode(code)).toBeNull();
	});
});
