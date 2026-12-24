// Email de invitación (IN-FR-009, 010; spec 009): asunto fijo, texto y HTML, regalo y caducidad, mensaje del remitente
// diferenciado y escapado, enlace, privacidad y soporte.
import { describe, expect, it } from 'vitest';
import { invitationEmail, type InvitationEmailInput } from './invitation';
import { escapeHtml } from './layout';

const LINK = 'https://cuenta.mardomingo.com/invitacion?token=abc123';
const PRIVACY = 'https://cuenta.mardomingo.com/privacidad';
const SUPPORT = 'soporte@mardomingo.com';

const input = (overrides: Partial<InvitationEmailInput> = {}): InvitationEmailInput => ({
	locale: 'es',
	link: LINK,
	credits: 10_000,
	expiryDays: 90,
	message: null,
	privacyUrl: PRIVACY,
	supportEmail: SUPPORT,
	...overrides
});

describe('email de invitación', () => {
	it('[IN-FR-009] texto y HTML llevan el regalo, la caducidad, el enlace, su validez, la privacidad y el soporte', () => {
		const mail = invitationEmail(input());

		expect(mail.subject).toBe('Te han invitado a Cuenta Mardomingo');
		for (const body of [mail.text, mail.html]) {
			expect(body).toContain('10.000');
			expect(body).toContain('90 días');
			expect(body).toContain('7 días');
			expect(body).toContain(PRIVACY);
			expect(body).toContain(SUPPORT);
		}
		expect(mail.text).toContain(LINK);
		expect(mail.html).toContain(escapeHtml(LINK));
	});

	it('sin caducidad lo dice', () => {
		const mail = invitationEmail(input({ expiryDays: null }));

		expect(mail.text).toContain('no caducan');
		expect(mail.text).not.toContain('90 días');
	});

	it('con importe 0 no habla de saldo', () => {
		const mail = invitationEmail(input({ credits: 0 }));

		for (const body of [mail.text, mail.html]) {
			expect(body).not.toMatch(/crédito|regalo|caducan/i);
		}
	});

	it('[IN-FR-010] el mensaje va como texto del remitente, escapado y sin cambiar el asunto ni el enlace', () => {
		const message = '<a href="https://malo.test">pulsa</a>\nAsunto: otro';
		const mail = invitationEmail(input({ message }));

		expect(mail.subject).toBe('Te han invitado a Cuenta Mardomingo');
		expect(mail.html).not.toContain('<a href="https://malo.test"');
		expect(mail.html).toContain('&lt;a href=&quot;https://malo.test&quot;&gt;');
		expect(mail.text).toContain('> <a href="https://malo.test">pulsa</a>\n> Asunto: otro');
		expect(mail.text).toContain('Mensaje de quien te invita');
	});

	it('sin mensaje no aparece el apartado', () => {
		expect(invitationEmail(input()).text).not.toContain('Mensaje de quien te invita');
	});
});
