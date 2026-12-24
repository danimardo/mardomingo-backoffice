// Aceptar una invitación contra SQLite real (spec 009; IN-FR-015 a 019, 022, 030, 031; R-03, R-10, R-11): todo o nada, una sola
// vez, cuenta normal verificada y, si ya había cuenta, contraseña nueva y sesiones cerradas.
import { eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
	PASSWORD,
	codeOf,
	registration,
	verificationTokenFor
} from '../../../../../tests/builders/accounts';
import {
	CREDIT,
	INVITED,
	acceptInput,
	invitationInput,
	invitationTokenFor,
	invitationsFixture,
	userByEmail,
	type InvitationsFixture
} from '../../../../../tests/builders/invitations';
import { createAccounts } from './index';
import { creditBuckets, dailyCapExemptions, giftBuckets, welcomeGrants } from '../credits/schema';
import { termsAcceptances } from '../legal/schema';
import { account, invitations, session, user } from './schema';

const DAY = 86_400_000;
const OTHER_PASSWORD = 'otra-contraseña-456';
// La plantilla de pruebas concede 1.000 créditos de bienvenida además del regalo (IN-FR-022).
const WELCOME = 1000 * CREDIT;
const GIFT = 1000 * CREDIT;
let fixture: InvitationsFixture;

beforeEach(() => {
	fixture = invitationsFixture();
});

afterEach(() => {
	fixture.close();
});

const db = () => fixture.database.db;
const accept = (token: string, overrides: Record<string, unknown> = {}) =>
	fixture.accounts.invitations.accept(acceptInput(token, overrides));
const balanceOfUser = (id: string) => fixture.credits.getBalance(id).totalMicro;

async function invite(overrides: Parameters<typeof invitationInput>[0] = {}): Promise<string> {
	await fixture.accounts.invitations.create(invitationInput(overrides));
	return invitationTokenFor(fixture, overrides.email ?? INVITED);
}

function idOfInvited(): string {
	const row = userByEmail(fixture);
	if (row === undefined) throw new Error('no hay cuenta');
	return row.id;
}

describe('idioma de la cuenta creada al aceptar [BE-FR-121]', () => {
	it.each([
		{ enabled: ['es', 'en'] as const, chosen: 'en', stored: 'en' },
		{ enabled: ['es'] as const, chosen: 'es', stored: null }
	])('con $enabled activos nace con $stored', async ({ enabled, chosen, stored }) => {
		const enabledLocales = () => enabled;
		fixture.accounts = createAccounts({
			...fixture.config,
			enabledLocales,
			notifications: { ...fixture.config.notifications, enabledLocales }
		});
		const token = await invite({ locale: chosen });

		expect(await accept(token)).toMatchObject({ status: 'accepted' });

		expect(userByEmail(fixture)?.locale).toBe(stored);
	});
});

async function signIn(password: string): Promise<boolean> {
	try {
		await fixture.accounts.auth.api.signInEmail({
			body: { email: INVITED, password },
			headers: new Headers()
		});
		return true;
	} catch {
		return false;
	}
}

describe('aceptar [BE-FR-109/CA1] [BE-FR-109/CA2] [BE-FR-109/CA3] [BE-FR-110/CA3] [BE-FR-110/CA4]', () => {
	it('crea la cuenta verificada con aceptaciones y saldo, gasta el enlace y vacía la invitación', async () => {
		const token = await invite({ message: 'Hola' });
		expect(fixture.accounts.invitations.byToken(token, null)).toEqual({
			email: INVITED,
			amountMicro: 1000 * CREDIT,
			expiryDays: 90
		});

		expect(await accept(token)).toMatchObject({ status: 'accepted' });

		const created = userByEmail(fixture);
		expect(created).toMatchObject({ emailVerified: true, signupIp: null, role: 'user' });
		expect(balanceOfUser(idOfInvited())).toBe(WELCOME + GIFT);
		expect(
			db()
				.select()
				.from(termsAcceptances)
				.where(eq(termsAcceptances.userId, idOfInvited()))
				.all()
				.map((item) => item.document)
				.sort()
		).toEqual(['age_declaration', 'aup', 'privacy', 'terms']);
		expect(db().select().from(invitations).all()[0]).toMatchObject({
			status: 'accepted',
			userId: idOfInvited(),
			email: null,
			message: null,
			tokenHash: null
		});
		expect(fixture.accounts.invitations.byToken(token, null)).toBeNull();
		expect(await accept(token)).toEqual({ status: 'invalid' });
		expect(balanceOfUser(idOfInvited())).toBe(WELCOME + GIFT);
		expect(fixture.credits.checkLedger()).toEqual([]);
	});

	it('la cuenta creada inicia sesión y recupera la contraseña como cualquier otra', async () => {
		await accept(await invite());

		expect(await signIn(PASSWORD)).toBe(true);
		await fixture.accounts.requestPasswordReset({ email: INVITED, remoteIp: null });
		await fixture.accounts.drainEmails();
		const link = fixture.mail.sent.at(-1)?.text ?? '';
		const token = /recuperar\/nueva\?token=([^\s&]+)/.exec(link)?.[1];
		expect(token).toBeDefined();
		await fixture.accounts.resetPassword({
			token: decodeURIComponent(token ?? ''),
			password: OTHER_PASSWORD
		});
		expect(await signIn(OTHER_PASSWORD)).toBe(true);
	});

	it('[SC-003] dos envíos simultáneos crean una cuenta y abonan una vez', async () => {
		const token = await invite();

		const results = await Promise.all([accept(token), accept(token)]);

		expect(results.map((item) => item.status).sort()).toEqual(['accepted', 'invalid']);
		expect(db().select().from(giftBuckets).all()).toHaveLength(1);
	});

	it('[IN-FR-017] si algo falla, no queda nada a medias y el enlace sigue valiendo', async () => {
		const token = await invite();
		const spy = vi.spyOn(fixture.credits, 'grantGift').mockImplementation(() => {
			throw new Error('fallo inyectado');
		});

		await expect(accept(token)).rejects.toThrow('fallo inyectado');

		expect(userByEmail(fixture)).toBeUndefined();
		expect(db().select().from(account).all()).toHaveLength(0);
		expect(db().select().from(termsAcceptances).all()).toHaveLength(0);
		spy.mockRestore();
		expect(await accept(token)).toMatchObject({ status: 'accepted' });
	});

	it('con una versión legal que ya no es la vigente no crea nada', async () => {
		const token = await invite();

		expect(
			await codeOf(() =>
				accept(token, {
					versions: { terms: '2000-01-01', privacy: '2000-01-01', aup: '2000-01-01' }
				})
			)
		).toBe('LEGAL_VERSION_CHANGED');
		expect(userByEmail(fixture)).toBeUndefined();
	});

	it('un enlace caducado, inventado o sustituido no sirve', async () => {
		const token = await invite();

		expect(await accept('A'.repeat(43))).toEqual({ status: 'invalid' });
		fixture.clock.advance(7 * DAY);
		expect(await accept(token)).toEqual({ status: 'invalid' });
		expect(userByEmail(fixture)).toBeUndefined();
	});

	it('[R-10] sustituye una cuenta sin verificar con el mismo correo', async () => {
		const token = await invite();
		await fixture.accounts.register(
			registration({ email: INVITED, password: OTHER_PASSWORD, remoteIp: '203.0.113.50' })
		);
		const before = idOfInvited();

		expect(await accept(token)).toMatchObject({ status: 'accepted' });

		expect(idOfInvited()).not.toBe(before);
		expect(await signIn(OTHER_PASSWORD)).toBe(false);
		expect(await signIn(PASSWORD)).toBe(true);
		expect(balanceOfUser(idOfInvited())).toBe(WELCOME + GIFT);
	});

	it('[IN-FR-030] verificar una cuenta propia no abona el regalo', async () => {
		await invite();
		await fixture.accounts.register(registration({ email: INVITED, remoteIp: '203.0.113.50' }));
		await fixture.accounts.verifyEmail(verificationTokenFor(fixture.mail, INVITED));

		expect(balanceOfUser(idOfInvited())).toBe(WELCOME);
		expect(db().select().from(giftBuckets).all()).toHaveLength(0);
	});

	it('[IN-FR-030] sobre una cuenta verificada: contraseña nueva, sesiones cerradas, regalo una vez y sin otra bienvenida', async () => {
		const token = await invite();
		await fixture.accounts.register(
			registration({ email: INVITED, password: OTHER_PASSWORD, remoteIp: '203.0.113.50' })
		);
		await fixture.accounts.verifyEmail(verificationTokenFor(fixture.mail, INVITED));
		expect(await signIn(OTHER_PASSWORD)).toBe(true);
		const id = idOfInvited();
		const welcomes = db().select().from(welcomeGrants).all().length;

		expect(await accept(token)).toMatchObject({ status: 'accepted' });

		expect(idOfInvited()).toBe(id);
		// La sesión que queda es la que acaba de abrir la aceptación.
		expect(db().select().from(session).where(eq(session.userId, id)).all()).toHaveLength(1);
		expect(await signIn(OTHER_PASSWORD)).toBe(false);
		expect(await signIn(PASSWORD)).toBe(true);
		expect(balanceOfUser(id)).toBe(WELCOME + GIFT);
		expect(db().select().from(welcomeGrants).all()).toHaveLength(welcomes);
		expect(await accept(token)).toEqual({ status: 'invalid' });
		expect(balanceOfUser(id)).toBe(WELCOME + GIFT);
	});

	it('una cuenta bloqueada no cambia y el enlace se trata como no válido', async () => {
		const token = await invite();
		db()
			.insert(user)
			.values({ id: 'usr_b', name: '', email: INVITED, emailVerified: true, banned: true })
			.run();

		expect(fixture.accounts.invitations.byToken(token, null)).toBeNull();
		expect(await accept(token)).toEqual({ status: 'invalid' });
		expect(db().select().from(account).all()).toHaveLength(0);
		expect(db().select().from(creditBuckets).all()).toHaveLength(0);
	});

	it('[IN-FR-031] «sin tope diario» queda anotado; con importe 0 no hay bolsa', async () => {
		await accept(await invite({ credits: 0, noDailyCap: true }));

		expect(db().select().from(dailyCapExemptions).all()).toEqual([
			expect.objectContaining({ userId: idOfInvited() })
		]);
		expect(db().select().from(giftBuckets).all()).toHaveLength(0);
	});

	it('[IN-FR-015] los intentos sobre el enlace se limitan por IP sin gastar el hueco de altas', async () => {
		let code = 'sin error';
		for (let attempt = 0; attempt < 200 && code === 'sin error'; attempt += 1) {
			code = await codeOf(() => accept('B'.repeat(43)));
		}
		expect(code).toBe('RATE_LIMITED');
		await expect(
			Promise.resolve().then(() =>
				fixture.accounts.invitations.byToken('B'.repeat(43), acceptInput('').remoteIp)
			)
		).rejects.toMatchObject({ code: 'RATE_LIMITED' });
		await fixture.accounts.register(registration({ email: 'otra@ejemplo.es' }));
		expect(db().select().from(user).where(eq(user.email, 'otra@ejemplo.es')).all()).toHaveLength(1);
	});
});
