// Bienvenida desactivada (spec 002, LV-FR-03): con `welcome_credits` a 0 no hay regalo en ninguna app. No se crea bolsa ni
// movimiento, la cuenta queda con saldo 0, la forma normalizada del email no se consume y, si la administración subiera el
// valor más adelante, esa persona aún podría recibirlo.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { creditsFixture, type CreditsFixture } from '../../../../../tests/builders/credits';
import { eventsNamed } from '../../../../../tests/builders/fake-logger';
import { updateSetting } from '../apps';
import { bucketsOf } from './service';

let f: CreditsFixture;
let userId: string;
let adminId: string;

function setWelcome(value: number): void {
	updateSetting(f.deps.apps, {
		actorId: adminId,
		key: 'welcome_credits',
		value,
		reason: 'Prueba de la bienvenida'
	});
}

beforeEach(() => {
	f = creditsFixture(Date.UTC(2026, 11, 19, 8, 0, 0));
	userId = f.addUser('usr_sin_regalo');
	adminId = f.addUser('adm_sin_regalo', 'admin');
	setWelcome(0);
});

afterEach(() => {
	f.close();
});

describe('bienvenida con welcome_credits = 0 (LV-FR-03)', () => {
	it('no concede bolsa ni movimiento y lo deja registrado como desactivada', () => {
		const outcome = f.credits.grantWelcome({ userId, emailNormalizedHash: 'hash-sin-regalo' });

		expect(outcome).toEqual({ status: 'denied', reason: 'disabled' });
		expect(bucketsOf(f.deps, userId)).toEqual([]);
		expect(f.credits.welcomeOf(userId)).toBeNull();
		expect(eventsNamed(f.logger, 'credits.welcome.denied')).toHaveLength(1);
	});

	it('no consume la forma del email: al subir el valor, la misma persona aún recibe la bienvenida', () => {
		f.credits.grantWelcome({ userId, emailNormalizedHash: 'hash-pendiente' });
		setWelcome(1_000_000_000);

		const outcome = f.credits.grantWelcome({ userId, emailNormalizedHash: 'hash-pendiente' });

		expect(outcome.status).toBe('granted');
		expect(bucketsOf(f.deps, userId)).toHaveLength(1);
	});
});
