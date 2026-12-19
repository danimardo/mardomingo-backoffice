// Datos iniciales del sistema (T080, T093, T096): parámetros, app `secretario`, paquetes, versiones provisionales de los
// documentos legales y lista de dominios desechables. Se aplica en `init` después de migrar y es idempotente: dos
// arranques dejan la misma base de datos. Lo llama solo `hooks.server.ts` (y el global-setup de las pruebas).
import type { Clock } from './adapters/clock/clock';
import type { Db } from './db/client';
import { immediateTransaction } from './db/tx';
import { seedDisposableDomains } from './features/accounts';
import { seedApps } from './features/apps';
import { seedSync } from './features/sync';
import { seedLegalDocuments } from './features/legal';
import { seedPayments } from './features/payments';
import type { IdGenerator } from './shared/ids';

export function seedDefaults(
	db: Db,
	clock: Clock,
	ids: IdGenerator,
	options: {
		readonly registrationsPerIp24h?: number | undefined;
		readonly loginsPerIp15min?: number | undefined;
		readonly signupAttemptsPerIpHour?: number | undefined;
		/** Solo para pruebas: sustituye el valor por defecto (0, sin regalo) de `welcome_credits`. */
		readonly welcomeCredits?: number | undefined;
	} = {}
): void {
	immediateTransaction(db, (tx) => {
		const now = clock.now();
		seedApps(tx, now, {
			...(options.registrationsPerIp24h === undefined
				? {}
				: { registrations_per_ip_24h: options.registrationsPerIp24h }),
			...(options.loginsPerIp15min === undefined
				? {}
				: { login_per_ip_15min: options.loginsPerIp15min }),
			...(options.signupAttemptsPerIpHour === undefined
				? {}
				: { signup_attempts_per_ip_hour: options.signupAttemptsPerIpHour }),
			...(options.welcomeCredits === undefined ? {} : { welcome_credits: options.welcomeCredits })
		});
		seedSync(tx, now);
		seedPayments(tx, now);
		seedLegalDocuments(tx, () => ids('ldoc'), now);
		seedDisposableDomains(tx, now);
	});
}
