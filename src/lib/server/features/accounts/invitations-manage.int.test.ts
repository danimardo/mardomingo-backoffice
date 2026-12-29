// Seguir, reenviar, anular, borrar datos y purgar invitaciones (spec 009; IN-FR-013, 024 a 028; R-08, R-13).
import { toEpochMs } from '$lib/shared/time';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
	ADMIN_ID,
	INVITED,
	acceptInput,
	invitationInput,
	invitationTokenFor,
	invitationsFixture,
	type InvitationsFixture
} from '../../../../../tests/builders/invitations';
import { createAccounts } from './index';
import { adminAudit } from '../audit/schema';
import { giftsBetween } from '../credits';
import { invitationSignupsBetween } from './stats-facts';
import { invitations, user } from './schema';

const NEVER = toEpochMs(0);
const DAY = 86_400_000;
let fixture: InvitationsFixture;

beforeEach(() => {
	fixture = invitationsFixture();
});

afterEach(() => {
	fixture.close();
});

const db = () => fixture.database.db;
const row = () => db().select().from(invitations).all()[0];
const service = () => fixture.accounts.invitations;
const accept = (token: string) => service().accept(acceptInput(token));

async function invite(overrides: Parameters<typeof invitationInput>[0] = {}): Promise<string> {
	const result = await service().create(invitationInput(overrides));
	if (result.status !== 'created') throw new Error(result.status);
	return result.id;
}

const resend = (id: string) => service().resend({ adminId: ADMIN_ID, id });
const revoke = (id: string) =>
	service().revoke({ adminId: ADMIN_ID, id, reason: 'error al escribir' });
const erase = (id: string) =>
	service().erase({ adminId: ADMIN_ID, id, reason: 'lo pide la persona' });

describe('reenviar [BE-FR-108/CA3]', () => {
	it('genera un enlace nuevo de 7 días e invalida el anterior, como mucho una vez por minuto', async () => {
		const id = await invite();
		const first = invitationTokenFor(fixture);

		expect(await resend(id)).toEqual({ status: 'too_soon', waitMs: 60_000 });
		fixture.clock.advance(60_000);
		expect(await resend(id)).toEqual({ status: 'resent', sent: true });

		expect(row()).toMatchObject({ sendCount: 2, linkExpiresAt: fixture.clock.now() + 7 * DAY });
		expect(await accept(first)).toEqual({ status: 'invalid' });
		expect(await accept(invitationTokenFor(fixture))).toMatchObject({ status: 'accepted' });
		expect(await resend(id)).toEqual({ status: 'accepted' });
		expect(revoke(id)).toEqual({ status: 'accepted' });
		expect(erase(id)).toEqual({ status: 'accepted' });
	});

	it('una caducada vuelve a estar pendiente, salvo que ya haya cuenta verificada', async () => {
		const id = await invite();
		fixture.clock.advance(8 * DAY);

		expect(await resend(id)).toEqual({ status: 'resent', sent: true });
		expect(row()).toMatchObject({ status: 'pending', resolvedAt: null });

		fixture.clock.advance(8 * DAY);
		db().insert(user).values({ id: 'usr_x', name: '', email: INVITED, emailVerified: true }).run();
		expect(await resend(id)).toEqual({ status: 'account_exists', userId: 'usr_x' });
	});

	it('tras un fallo de envío se puede reintentar', async () => {
		fixture.mail.fail('internal_server_error');
		const id = await invite();
		fixture.mail.fail(undefined);
		fixture.clock.advance(60_000);

		expect(await resend(id)).toEqual({ status: 'resent', sent: true });
		expect(row()?.sendStatus).toBe('sent');
	});
});

describe('idioma de la invitación [BE-FR-121]', () => {
	const inEnglish = () => {
		const enabledLocales = () => ['es', 'en'] as const;
		fixture.accounts = createAccounts({
			...fixture.config,
			enabledLocales,
			notifications: { ...fixture.config.notifications, enabledLocales }
		});
	};

	it('el correo y el reenvío salen en él, con la privacidad de ese idioma', async () => {
		inEnglish();
		const id = await invite({ locale: 'en' });
		fixture.clock.advance(60_000);
		await resend(id);

		expect(fixture.mail.sent).toHaveLength(2);
		for (const mail of fixture.mail.sent) {
			expect(mail.html).toContain('<html lang="en">');
			expect(mail.text).toContain('/en/privacidad');
		}
	});

	it('sin elegirlo es español, y un idioma no activo se rechaza', async () => {
		inEnglish();
		await invite();
		expect(row()?.locale).toBe('es');
		expect(fixture.mail.sent[0]?.text).not.toContain('/en/privacidad');

		await expect(invite({ email: 'otra@ejemplo.es', locale: 'fr' })).rejects.toMatchObject({
			code: 'VALIDATION_ERROR'
		});
	});
});

describe('anular y borrar datos', () => {
	it('anular deja el enlace sin valor y audita el motivo', async () => {
		const id = await invite();
		const token = invitationTokenFor(fixture);

		expect(revoke(id)).toMatchObject({ status: 'done' });
		expect(row()).toMatchObject({ status: 'revoked', tokenHash: null, email: INVITED });
		expect(await accept(token)).toEqual({ status: 'invalid' });
		expect(await resend(id)).toEqual({ status: 'revoked' });
		expect(
			db()
				.select()
				.from(adminAudit)
				.all()
				.map((entry) => entry.action)
		).toContain('accounts.invitation.revoke');
	});

	it('borrar datos anula y borra correo, mensaje y enlace en el momento', async () => {
		const id = await invite({ message: 'Hola' });

		expect(erase(id)).toMatchObject({ status: 'done' });

		expect(row()).toMatchObject({ status: 'revoked', email: null, message: null, tokenHash: null });
		expect(JSON.stringify(db().select().from(adminAudit).all())).not.toContain(INVITED);
	});
});

describe('retención (IN-FR-026, SC-005) [BE-FR-111/CA2] [BE-FR-112/CA1]', () => {
	it('borra la fila de las resueltas antes del corte, conserva las demás y la auditoría [BE-FR-83]', async () => {
		const old = await invite({ email: 'a@ejemplo.es' });
		revoke(old);
		const cutoff = toEpochMs(fixture.clock.now() + DAY);
		fixture.clock.advance(2 * DAY);
		const recent = await invite({ email: 'b@ejemplo.es' });
		revoke(recent);
		const pending = await invite({ email: 'c@ejemplo.es' });
		const audited = db().select().from(adminAudit).all().length;

		fixture.accounts.purgeInvitations(cutoff);

		const ids = db()
			.select()
			.from(invitations)
			.all()
			.map((item) => item.id);
		expect(ids.sort()).toEqual([recent, pending].sort());
		expect(db().select().from(adminAudit).all()).toHaveLength(audited);
	});

	it('a los 30 días de caducar o anular borra correo, mensaje y enlace; antes, no', async () => {
		const revoked = await invite({ email: 'a@ejemplo.es', message: 'm' });
		await invite({ email: 'b@ejemplo.es', message: 'm' });
		revoke(revoked);

		fixture.clock.advance(30 * DAY - 1);
		expect(fixture.accounts.purgeInvitations(NEVER)).toBe(0);
		fixture.clock.advance(1);
		expect(fixture.accounts.purgeInvitations(NEVER)).toBe(1);
		fixture.clock.advance(7 * DAY);
		expect(fixture.accounts.purgeInvitations(NEVER)).toBe(1);
		expect(fixture.accounts.purgeInvitations(NEVER)).toBe(0);

		const all = db().select().from(invitations).all();
		expect(all.map((item) => [item.email, item.message, item.tokenHash])).toEqual([
			[null, null, null],
			[null, null, null]
		]);
		const [, expired] = all;
		expect(expired?.status).toBe('expired');
		expect(await resend(expired?.id ?? '')).toEqual({ status: 'unavailable' });
	});

	it('anular una ya caducada no alarga el plazo', async () => {
		const id = await invite();
		fixture.clock.advance(36 * DAY);
		revoke(id);
		fixture.clock.advance(DAY);

		expect(fixture.accounts.purgeInvitations(NEVER)).toBe(1);
	});
});

describe('lista y detalle', () => {
	it('pagina de 25, ordena y da el estado y el correo de la cuenta si se aceptó', async () => {
		const id = await invite({ email: 'b@ejemplo.es', credits: 10 });
		await accept(invitationTokenFor(fixture, 'b@ejemplo.es'));
		await invite({ email: 'a@ejemplo.es', credits: 20 });
		fixture.mail.fail('x');
		await invite({ email: 'c@ejemplo.es', credits: 5 });

		const byEmail = service().list({ page: 1, order: 'correo', direction: 'asc' });
		expect(byEmail.rows.map((item) => [item.email, item.state])).toEqual([
			['a@ejemplo.es', 'pending'],
			['b@ejemplo.es', 'accepted'],
			['c@ejemplo.es', 'send_failed']
		]);
		expect(byEmail.pages).toBe(1);
		expect(
			service()
				.list({ page: 1, order: 'saldo', direction: 'desc' })
				.rows.map((item) => item.email)
		).toEqual(['a@ejemplo.es', 'b@ejemplo.es', 'c@ejemplo.es']);
		for (const order of ['fecha', 'estado'] as const) {
			expect(service().list({ page: 1, order, direction: 'asc' }).rows).toHaveLength(3);
		}
		expect(service().detail(id)).toMatchObject({ email: 'b@ejemplo.es', state: 'accepted' });
		expect(service().detail('ivt_no')).toBeNull();
	});
});

describe('borrado y exportación de la cuenta (IN-FR-028) [BE-FR-111/CA3]', () => {
	it('la exportación lleva fechas, importe y caducidad, y el borrado anula el motivo', async () => {
		await invite();
		await accept(invitationTokenFor(fixture));
		const userId =
			db()
				.select()
				.from(user)
				.all()
				.find((item) => item.email === INVITED)?.id ?? '';

		expect(fixture.accounts.exportInvitations(userId)).toEqual([
			expect.objectContaining({ amountMicro: 1_000_000_000, expiryDays: 90 })
		]);
		fixture.accounts.eraseInvitationsOf(userId);
		expect(row()).toMatchObject({ reason: null, revokeReason: null });
	});
});

describe('estadísticas (IN-FR-023)', () => {
	it('da el saldo regalado y las altas creadas por invitación, no las cuentas que ya existían', async () => {
		await invite({ email: 'nueva@ejemplo.es', credits: 3 });
		fixture.clock.advance(1000);
		await accept(invitationTokenFor(fixture, 'nueva@ejemplo.es'));
		await invite({ email: 'antigua@ejemplo.es', credits: 2 });
		db()
			.insert(user)
			.values({ id: 'usr_antigua', name: '', email: 'antigua@ejemplo.es', emailVerified: true })
			.run();
		fixture.clock.advance(1000);
		await accept(invitationTokenFor(fixture, 'antigua@ejemplo.es'));
		const period = { fromMs: 0, toMs: fixture.clock.now() };

		expect(
			giftsBetween(db(), period)
				.map((row) => row.micro)
				.sort()
		).toEqual([2_000_000, 3_000_000]);
		expect(invitationSignupsBetween(db(), period)).toBe(1);
	});
});
