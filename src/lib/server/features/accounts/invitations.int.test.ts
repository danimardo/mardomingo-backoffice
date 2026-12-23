// Crear invitaciones contra SQLite real (spec 009; IN-FR-001 a 008, 012, 025; R-09): sin cuenta ni saldo, una sola pendiente por
// dirección, envío repetido sin efecto y auditoría sin correo ni mensaje.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
	ADMIN_ID,
	CREDIT,
	INVITED,
	invitationInput,
	invitationTokenFor,
	invitationsFixture,
	userByEmail,
	type InvitationsFixture
} from '../../../../../tests/builders/invitations';
import { eventsNamed } from '../../../../../tests/builders/fake-logger';
import { adminAudit } from '../audit/schema';
import { creditBuckets } from '../credits/schema';
import { invitations, user } from './schema';

const DAY = 86_400_000;
let fixture: InvitationsFixture;

beforeEach(() => {
	fixture = invitationsFixture();
});

afterEach(() => {
	fixture.close();
});

const db = () => fixture.database.db;
const rows = () => db().select().from(invitations).all();
const create = (overrides: Parameters<typeof invitationInput>[0] = {}) =>
	fixture.accounts.invitations.create(invitationInput(overrides));

function insertAccount(email: string, extra: { emailVerified?: boolean; banned?: boolean } = {}) {
	db()
		.insert(user)
		.values({ id: `usr_${email}`, name: '', email, emailNormalized: email, ...extra })
		.run();
	return `usr_${email}`;
}

describe('crear una invitación [BE-FR-108/CA2] [BE-FR-111/CA1]', () => {
	it('envía un correo con el enlace, queda pendiente y no crea cuenta ni saldo', async () => {
		const result = await create({ email: 'Ana@Ejemplo.es ', message: 'Hola' });

		expect(result).toMatchObject({ status: 'created', sent: true });
		expect(rows()).toEqual([
			expect.objectContaining({
				email: INVITED,
				message: 'Hola',
				status: 'pending',
				sendStatus: 'sent',
				sendCount: 1,
				amountMicro: 1000 * CREDIT,
				expiryDays: 90,
				linkExpiresAt: fixture.clock.now() + 7 * DAY
			})
		]);
		const token = invitationTokenFor(fixture);
		expect(rows()[0]?.tokenHash).not.toContain(token);
		expect(userByEmail(fixture)).toBeUndefined();
		expect(db().select().from(creditBuckets).all()).toHaveLength(0);
	});

	it('[SC-004] audita sin correo ni mensaje, y los registros tampoco los llevan', async () => {
		await create({ message: 'secreto', noDailyCap: true });

		const entry = db().select().from(adminAudit).all()[0];
		expect(entry).toMatchObject({
			adminId: ADMIN_ID,
			action: 'accounts.invitation.create',
			entity: 'invitation',
			entityId: rows()[0]?.id,
			reason: 'alta de prueba'
		});
		const text = JSON.stringify([entry, fixture.logger.events]);
		expect(text).not.toContain(INVITED);
		expect(text).not.toContain('secreto');
		expect(text).not.toContain(invitationTokenFor(fixture));
		expect(JSON.stringify(entry?.after)).toContain('"noDailyCap":true');
	});

	it('una cuenta verificada o bloqueada no se invita; una sin verificar, sí', async () => {
		const verified = insertAccount('v@ejemplo.es', { emailVerified: true });
		const banned = insertAccount('b@ejemplo.es', { banned: true });
		insertAccount('s@ejemplo.es');

		expect(await create({ email: 'v@ejemplo.es' })).toEqual({
			status: 'account_exists',
			userId: verified
		});
		expect(await create({ email: 'b@ejemplo.es' })).toEqual({
			status: 'account_exists',
			userId: banned
		});
		expect(await create({ email: 's@ejemplo.es' })).toMatchObject({ status: 'created' });
		expect(fixture.mail.sent).toHaveLength(1);
	});

	it('solo una pendiente por dirección; la vencida se cierra y deja invitar de nuevo', async () => {
		const first = await create();
		if (first.status !== 'created') throw new Error('debía crearse');

		expect(await create()).toEqual({ status: 'pending_exists', id: first.id });

		fixture.clock.advance(7 * DAY);
		expect(await create()).toMatchObject({ status: 'created' });
		expect(
			rows()
				.map((row) => row.status)
				.sort()
		).toEqual(['expired', 'pending']);
	});

	it('[IN-FR-005] repetir el mismo formulario, también a la vez, no crea ni envía otra', async () => {
		const results = await Promise.all([create({ formKey: 'f1' }), create({ formKey: 'f1' })]);

		expect(results.map((item) => item.status).sort()).toEqual(['created', 'repeated']);
		expect(await create({ formKey: 'f1' })).toMatchObject({ status: 'repeated' });
		expect(rows()).toHaveLength(1);
		expect(fixture.mail.sent).toHaveLength(1);
	});

	it('[IN-FR-012] si el envío falla, la invitación se conserva marcada', async () => {
		fixture.mail.fail('rate_limit_exceeded');

		expect(await create()).toMatchObject({ status: 'created', sent: false });
		expect(rows()[0]).toMatchObject({ status: 'pending', sendStatus: 'failed' });
	});

	it('rechaza datos no válidos sin escribir ni enviar', async () => {
		for (const bad of [
			{ credits: -1 },
			{ credits: 100_001 },
			{ expiryDays: 0 },
			{ message: 'a'.repeat(501) },
			{ reason: ' ' },
			{ reason: 'para x@y.es' }
		]) {
			await expect(create(bad)).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
		}
		expect(rows()).toHaveLength(0);
		expect(fixture.mail.sent).toHaveLength(0);
		expect(eventsNamed(fixture.logger, 'accounts.invitation.created')).toHaveLength(0);
	});

	it('[IN-FR-007] avisa de dominio desechable y de forma normalizada compartida', async () => {
		insertAccount('pepe@ejemplo.es', { emailVerified: true });
		db().update(user).set({ emailNormalized: 'pepe@ejemplo.es' }).run();

		expect(fixture.accounts.invitations.check('pepe+a@ejemplo.es')).toEqual({
			status: 'free',
			disposable: false,
			sharedNormalized: true
		});
		expect(fixture.accounts.invitations.check('x@mailinator.com')).toMatchObject({
			disposable: true
		});
	});
});
