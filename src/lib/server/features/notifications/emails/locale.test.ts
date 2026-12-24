// Idioma de cada plantilla (BE-FR-121; ID-FR-015): todos sus textos se piden en el idioma del destinatario y el HTML lo
// declara. Los mensajes se sustituyen por `idioma:clave`, porque solo están compilados los españoles.
import { describe, expect, it, vi } from 'vitest';
import { createFakeEmailSender } from '$lib/server/adapters/resend/fake-sender';
import { createFakeLogger } from '../../../../../../tests/builders/fake-logger';
import { sendAccountEmail, type AccountEmail } from '../service';
import { adminAlertEmail } from './admin-alert';

vi.mock('$lib/paraglide/runtime.js', async (importOriginal) => ({
	...(await importOriginal<typeof import('$lib/paraglide/runtime.js')>()),
	toLocale: (value: string) => value
}));
vi.mock('$lib/paraglide/messages.js', async (importOriginal) => {
	const actual = await importOriginal<typeof import('$lib/paraglide/messages.js')>();
	type Tagged = (inputs: unknown, options?: { locale?: string }) => string;
	const tagged = Object.keys(actual).map((key): [string, Tagged] => [
		key,
		(_inputs: unknown, options?: { locale?: string }) => `${options?.locale ?? 'sin'}:${key};`
	]);
	return Object.fromEntries(tagged);
});

const TO = 'persona@ejemplo.es';
const LINK = 'https://cuenta.mardomingo.test/verificar?token=abc';
const base = { to: TO, link: LINK, locale: 'en', idempotencyKey: 'k' } as const;

const EMAILS: readonly AccountEmail[] = [
	{ ...base, reason: 'verification', appName: 'Secretario AI' },
	{ ...base, reason: 'password_reset' },
	{ ...base, reason: 'password_changed' },
	{ ...base, reason: 'email_change_verify' },
	{ ...base, reason: 'email_change_requested_notice' },
	{ ...base, reason: 'email_changed_notice' },
	{ ...base, reason: 'low_balance' },
	{ ...base, reason: 'invoice_available' },
	{ ...base, reason: 'legal_update' },
	{ ...base, reason: 'free_expiry_warning', expiry: { days: 7 } },
	{ ...base, reason: 'inactivity_notice', inactivity: { years: 2, noticeDays: 30 } },
	{
		...base,
		reason: 'invitation',
		invitation: { credits: 1000, expiryDays: 90, message: 'hola', privacyUrl: LINK }
	},
	{
		...base,
		reason: 'invitation',
		invitation: { credits: 1000, expiryDays: null, message: null, privacyUrl: LINK }
	}
];

async function send(email: AccountEmail, enabled: readonly ('es' | 'en')[] = ['es', 'en']) {
	const sender = createFakeEmailSender();
	await sendAccountEmail(
		{
			sender,
			logger: createFakeLogger(),
			supportEmail: () => 'soporte@mardomingo.com',
			enabledLocales: () => enabled
		},
		email
	);
	const [mail] = sender.sent;
	if (mail === undefined) throw new Error('no salió el correo');
	return mail;
}

describe('plantillas en el idioma del destinatario [BE-FR-121]', () => {
	it.each(EMAILS)(
		'$reason: asunto, texto y HTML en el idioma, con su `lang`',
		async (email: AccountEmail) => {
			const mail = await send(email);

			expect(mail.subject).toMatch(/^en:/);
			expect(mail.html).toContain('<html lang="en">');
			for (const body of [mail.text, mail.html]) {
				expect(body).toContain('en:notifications_footer_brand;');
				expect(body).not.toMatch(/(es|sin):notifications_/);
			}
		}
	);

	it.each([null, 'fr', 'xx'])(
		'con idioma «%s» (sin determinar o no activo) sale en español',
		async (locale) => {
			const mail = await send({ ...base, locale, reason: 'low_balance' });

			expect(mail.subject).toBe('es:notifications_low_balance_subject;');
			expect(mail.html).toContain('<html lang="es">');
		}
	);

	it('los avisos al administrador salen siempre en español', () => {
		const mail = adminAlertEmail({ kind: 'fx_stale', detail: '3', supportEmail: TO });

		expect(mail.html).toContain('<html lang="es">');
		expect(mail.text).not.toMatch(/(en|sin):notifications_/);
	});
});
