// Repositorio de autorizaciones contra SQLite real (spec 003, T012; OA-FR-06, OA-FR-08, OA-FR-13): las transiciones son
// atómicas y condicionadas por el estado y la caducidad; solo se guardan resúmenes; la purga borra por antigüedad.
import { eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { immediateTransaction } from '$lib/server/db/tx';
import { toEpochMs } from '$lib/shared/time';
import {
	accountsFixture,
	EMAIL,
	type AccountsFixture
} from '../../../../../tests/builders/accounts';
import { verifiedAccount } from '../../../../../tests/builders/app-session';
import { SEEDED_APP_ID } from '../../../../../tests/setup/integration.global-setup';
import {
	approveAuthorization,
	attachSession,
	claimCode,
	deleteSessionById,
	denyAuthorization,
	digestOf,
	findByCodeHash,
	findByRequestHash,
	insertAuthorization,
	purgeAuthorizations,
	revokeAuthorization
} from './oauth-repository';
import { oauthAuthorizations, session, user } from './schema';

const T0 = 1_800_000_000_000;
const CHALLENGE = 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM';

let fixture: AccountsFixture;
let userId: string;

beforeEach(async () => {
	fixture = accountsFixture();
	await verifiedAccount(fixture);
	const row = fixture.database.db
		.select({ id: user.id })
		.from(user)
		.where(eq(user.email, EMAIL))
		.get();
	if (row === undefined) throw new Error('falta la cuenta de prueba');
	userId = row.id;
});

afterEach(() => {
	fixture.close();
});

function insert(id: string, overrides: { now?: number; expiresAt?: number } = {}): string {
	const requestHash = digestOf(`solicitud-${id}`);
	immediateTransaction(fixture.database.db, (tx) => {
		insertAuthorization(tx, {
			id,
			requestHash,
			appId: SEEDED_APP_ID,
			redirectUri: 'http://127.0.0.1:49731/callback',
			state: 'estado-de-prueba',
			codeChallenge: CHALLENGE,
			intent: 'login',
			deviceName: null,
			now: toEpochMs(overrides.now ?? T0),
			expiresAt: toEpochMs(overrides.expiresAt ?? T0 + 600_000)
		});
	});
	return requestHash;
}

function tx<T>(work: Parameters<typeof immediateTransaction<T>>[1]): T {
	return immediateTransaction(fixture.database.db, work);
}

function approve(id: string, now = T0 + 1000, codeHash = digestOf(`codigo-${id}`)): boolean {
	return tx((t) =>
		approveAuthorization(t, {
			id,
			userId,
			codeHash,
			codeExpiresAt: toEpochMs(now + 60_000),
			now: toEpochMs(now)
		})
	);
}

describe('autorizaciones: transiciones atómicas', () => {
	it('guarda solo resúmenes y se busca por ellos', () => {
		const hash = insert('o1');
		expect(findByRequestHash(fixture.database.db, hash)?.status).toBe('pending');
		const raw = fixture.database.db.select().from(oauthAuthorizations).all();
		expect(raw).toHaveLength(1);
		expect(JSON.stringify(raw)).not.toContain('solicitud-o1');
		expect(approve('o1')).toBe(true);
		const found = findByCodeHash(fixture.database.db, digestOf('codigo-o1'));
		expect(found).toMatchObject({ id: 'o1', status: 'approved', userId });
	});

	it('solo una solicitud pendiente y vigente se aprueba, y solo una vez', () => {
		insert('o2');
		expect(approve('o2', T0 + 600_000)).toBe(false); // caducada exactamente a los 10 minutos
		expect(approve('o2', T0 + 599_999)).toBe(true);
		expect(approve('o2', T0 + 599_999, digestOf('otro'))).toBe(false);
	});

	it('cancelar solo vale desde pendiente', () => {
		insert('o3');
		expect(tx((t) => denyAuthorization(t, 'o3'))).toBe(true);
		expect(tx((t) => denyAuthorization(t, 'o3'))).toBe(false);
		expect(approve('o3')).toBe(false);
	});

	it('el código se canjea una sola vez y solo dentro de sus 60 segundos', () => {
		insert('o4');
		approve('o4', T0 + 1000); // el código caduca en T0 + 61 000
		expect(tx((t) => claimCode(t, 'o4', toEpochMs(T0 + 61_000)))).toBe(false);
		expect(tx((t) => claimCode(t, 'o4', toEpochMs(T0 + 60_999)))).toBe(true);
		expect(tx((t) => claimCode(t, 'o4', toEpochMs(T0 + 60_999)))).toBe(false);
		insert('o5');
		expect(tx((t) => claimCode(t, 'o5', toEpochMs(T0 + 2000)))).toBe(false); // sigue pendiente
	});

	it('revocar devuelve la sesión emitida y deja la solicitud inservible', () => {
		insert('o6');
		approve('o6');
		tx((t) => claimCode(t, 'o6', toEpochMs(T0 + 2000)));
		tx((t) => {
			attachSession(t, 'o6', 'sesion-1');
		});
		expect(tx((t) => revokeAuthorization(t, 'o6'))).toEqual({ sessionId: 'sesion-1' });
		expect(findByCodeHash(fixture.database.db, digestOf('codigo-o6'))?.status).toBe('revoked');
		expect(tx((t) => revokeAuthorization(t, 'o6'))).toEqual({ sessionId: null });
		expect(tx((t) => claimCode(t, 'o6', toEpochMs(T0 + 2000)))).toBe(false);
	});

	it('borrar una sesión que no existe no falla', () => {
		const before = fixture.database.db.select().from(session).all().length;
		expect(tx((t) => deleteSessionById(t, 'no-existe'))).toBe(0);
		expect(fixture.database.db.select().from(session).all()).toHaveLength(before);
	});

	it('la purga borra por antigüedad en cualquier estado', () => {
		insert('viejo', { now: T0 - 25 * 3_600_000, expiresAt: T0 - 25 * 3_600_000 + 600_000 });
		insert('reciente', { now: T0 - 23 * 3_600_000 });
		const purged = tx((t) => purgeAuthorizations(t, toEpochMs(T0 - 24 * 3_600_000)));
		expect(purged).toBe(1);
		expect(
			fixture.database.db.select({ id: oauthAuthorizations.id }).from(oauthAuthorizations).all()
		).toEqual([{ id: 'reciente' }]);
	});
});
