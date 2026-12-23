// Saldo de regalo contra SQLite real (spec 009; IN-FR-019, 020, 021, 031; R-04, R-05, R-06): un solo abono por invitación, sin
// marcar compra real, sin caducidad presentada como tal y consumida después del gratuito que caduca, y la exención del tope.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { insertInFlightOperation } from '../../../../../tests/builders/ai-operations';
import { creditsFixture, type CreditsFixture } from '../../../../../tests/builders/credits';
import { SEEDED_APP_ID } from '../../../../../tests/setup/integration.global-setup';
import { bucketsForAdmin } from './index';
import { creditBuckets, creditMovements, giftBuckets } from './schema';

const CREDIT = 1_000_000;
const DAY = 86_400_000;
const START = Date.UTC(2026, 9, 11, 8, 0, 0);

let fixture: CreditsFixture;
let userId: string;

beforeEach(() => {
	fixture = creditsFixture(START);
	fixture.addUser('usr_admin', 'admin');
	userId = fixture.addUser('usr_gift');
});

afterEach(() => {
	fixture.close();
});

function gift(
	overrides: { invitationId?: string; amountMicro?: number; expiryDays?: number | null } = {}
) {
	return fixture.credits.grantGift({
		userId,
		invitationId: 'ivt_1',
		amountMicro: 1000 * CREDIT,
		expiryDays: 90,
		adminId: 'usr_admin',
		reason: 'alta de prueba',
		...overrides
	});
}

function reserve(amountMicro: number) {
	return fixture.credits.reserve({
		userId,
		appId: SEEDED_APP_ID,
		operationId: insertInFlightOperation(fixture.db, { userId }),
		amountMicro
	});
}

describe('grantGift [BE-FR-110/CA1] [BE-FR-110/CA2]', () => {
	it('abona una sola vez por invitación', () => {
		expect(gift()).toBe('granted');
		expect(gift()).toBe('already_granted');

		expect(fixture.credits.getBalance(userId).totalMicro).toBe(1000 * CREDIT);
		expect(fixture.db.select().from(giftBuckets).all()).toHaveLength(1);
		expect(fixture.db.select().from(creditMovements).all()).toHaveLength(1);
		expect(fixture.credits.checkLedger()).toEqual([]);
	});

	it('se presenta como «gift» sin motivo, y no convierte la cuenta en cuenta con compras', () => {
		gift();

		expect(
			fixture.credits.movements({ userId, fromMs: null, toMs: null, appId: null, page: 1 }).rows
		).toEqual([expect.objectContaining({ type: 'gift', amountMicro: 1000 * CREDIT })]);
		expect(fixture.credits.exportMovements(userId)).toEqual([
			expect.objectContaining({ type: 'gift' })
		]);
		expect(fixture.credits.buckets(userId)).toEqual([
			expect.objectContaining({ source: 'gift', kind: 'free', expiresOn: '2027-01-09' })
		]);
		expect(bucketsForAdmin(fixture.db, userId, 10)).toEqual([
			expect.objectContaining({ source: 'gift' })
		]);
		expect(fixture.credits.realPurchaseUserIds([userId]).size).toBe(0);
	});

	it('con importe 0 no crea bolsa ni movimiento', () => {
		expect(gift({ amountMicro: 0 })).toBe('nothing');
		expect(fixture.db.select().from(creditBuckets).all()).toHaveLength(0);
	});

	it('una resta posterior del administrador sobre el regalo sigue siendo un ajuste', () => {
		gift();
		fixture.credits.adjust({
			adminId: 'usr_admin',
			userId,
			direction: 'debit',
			kind: 'free',
			amountMicro: CREDIT,
			reason: 'corrección',
			idempotencyKey: 'k1'
		});

		const types = fixture.credits.exportMovements(userId).map((row) => row.type);
		expect(types.sort()).toEqual(['adjustment', 'gift']);
	});

	it('sin caducidad: se lee como «sin caducidad», no avisa ni caduca y se consume tras el gratuito que caduca', () => {
		gift({ expiryDays: null, amountMicro: 500 * CREDIT });
		expect(fixture.credits.getBalance(userId).nextFreeExpiry).toBeNull();
		expect(fixture.credits.buckets(userId)[0]?.expiresOn).toBeNull();
		expect(bucketsForAdmin(fixture.db, userId, 10)[0]?.expiresAt).toBeNull();

		fixture.clock.advance(3650 * DAY);
		expect(fixture.credits.warnExpiringBuckets(7 * DAY)).toEqual([]);
		expect(fixture.credits.expireBuckets()).toBe(0);

		gift({ invitationId: 'ivt_2', expiryDays: 30, amountMicro: 100 * CREDIT });
		expect(fixture.credits.getBalance(userId).nextFreeExpiry).not.toBeNull();
		const held = reserve(150 * CREDIT);
		if (!held.ok) throw new Error('la reserva debía caber');
		fixture.credits.chargeAndRelease({ holdId: held.holdId, realCostMicro: 150 * CREDIT });

		expect(fixture.credits.buckets(userId)).toEqual([
			expect.objectContaining({ remainingMicro: 450 * CREDIT, expiresOn: null })
		]);
	});
});

describe('exemptFromDailyCap (IN-FR-031)', () => {
	it('quita el tope diario a la cuenta y es idempotente', () => {
		gift({ amountMicro: 2000 * CREDIT });
		expect(reserve(500 * CREDIT)).toEqual({ ok: false, reason: 'daily_free_limit' });

		fixture.credits.exemptFromDailyCap(userId);
		fixture.credits.exemptFromDailyCap(userId);

		expect(reserve(500 * CREDIT).ok).toBe(true);
	});
});
