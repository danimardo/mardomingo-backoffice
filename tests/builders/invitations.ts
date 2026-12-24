// Montaje de las pruebas de invitaciones (spec 009): la cuenta de `accounts` con un reloj que avanza a mano y un
// administrador ya insertado.
import { eq } from 'drizzle-orm';
import { createAccounts, type Accounts } from '$lib/server/features/accounts';
import { user } from '$lib/server/features/accounts/schema';
import { createCredits, type Credits } from '$lib/server/features/credits';
import { createIdGenerator } from '$lib/server/shared/ids';
import { accountsFixture, VERSIONS, IP, PASSWORD, type AccountsFixture } from './accounts';
import { mutableClock, type MutableClock } from './clock';
import { seededRandomBytes } from './ids';

export const INVITED = 'ana@ejemplo.es';
export const ADMIN_ID = 'usr_admin';
export const CREDIT = 1_000_000;

export interface InvitationsFixture extends AccountsFixture {
	/** Se puede sustituir por unas cuentas con otra configuración (idiomas activos). */
	accounts: Accounts;
	readonly clock: MutableClock;
	readonly credits: Credits;
}

export function invitationsFixture(): InvitationsFixture {
	const base = accountsFixture();
	const db = base.database.db;
	const logger = base.logger;
	const clock = mutableClock(Date.now());
	const ids = createIdGenerator(seededRandomBytes(57));
	const credits = createCredits({
		db,
		logger,
		clock,
		ids,
		apps: { db, logger, clock, ids },
		auditDeps: { clock, ids, logger }
	});
	const config = { ...base.config, clock, ids, credits };
	db.insert(user)
		.values({
			id: ADMIN_ID,
			name: '',
			email: 'jefa@mardomingo.test',
			role: 'admin',
			emailVerified: true
		})
		.run();
	return { ...base, config, accounts: createAccounts(config), clock, credits };
}

export function invitationInput(
	overrides: Partial<Parameters<Accounts['invitations']['create']>[0]> = {}
) {
	return {
		adminId: ADMIN_ID,
		email: INVITED,
		credits: 1000,
		expiryDays: 90,
		message: null,
		noDailyCap: false,
		reason: 'alta de prueba',
		formKey: `clave-${String(Math.random())}`,
		...overrides
	};
}

/** Token del último correo de invitación enviado a esa dirección. */
export function invitationTokenFor(fixture: InvitationsFixture, address: string = INVITED): string {
	const sent = fixture.mail.sent.filter(
		(item) => item.to === address && item.text.includes('/invitacion?token=')
	);
	const match = /token=([^\s&]+)/.exec(sent.at(-1)?.text ?? '');
	if (match?.[1] === undefined) throw new Error('no hay enlace de invitación');
	return decodeURIComponent(match[1]);
}

export function acceptInput(token: string, overrides: Record<string, unknown> = {}) {
	return {
		token,
		password: PASSWORD,
		versions: VERSIONS,
		ageDeclared: true,
		remoteIp: IP,
		...overrides
	};
}

export function userByEmail(fixture: InvitationsFixture, email: string = INVITED) {
	return fixture.database.db.select().from(user).where(eq(user.email, email)).get();
}
