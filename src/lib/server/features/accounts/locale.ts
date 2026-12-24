// Idioma guardado en la cuenta (BE-FR-119). Solo `accounts` lee y escribe `user.locale`.
import { and, eq, isNull } from 'drizzle-orm';
import type { Db } from '$lib/server/db/client';
import type { Tx } from '$lib/server/db/tx';
import type { Logger } from '$lib/server/logging/logger';
import type { Locale } from '$lib/shared/locale';
import { storableLocaleOf } from './domain/locale';
import { user } from './schema';

interface LocaleDeps {
	readonly db: Db;
	readonly logger: Logger;
	readonly enabledLocales: () => readonly Locale[];
}

/** Idioma de la cuenta, o `null` si aún no está determinado. */
export function localeOfUser(db: Db | Tx, userId: string): string | null {
	return (
		db.select({ locale: user.locale }).from(user).where(eq(user.id, userId)).get()?.locale ?? null
	);
}

/** Fija el idioma solo si la cuenta no tiene ninguno: nunca pisa una elección (inicio de sesión, invitación). */
export function rememberLocale(
	deps: LocaleDeps,
	userId: string,
	value: string | null | undefined,
	reason: 'login' | 'invitation',
	db: Db | Tx = deps.db
): void {
	const locale = storableLocaleOf(deps.enabledLocales(), value);
	if (locale === null) return;
	const changes = db
		.update(user)
		.set({ locale })
		.where(and(eq(user.id, userId), isNull(user.locale)))
		.run().changes;
	if (changes > 0) deps.logger.emit('accounts.locale.set', { reason });
}

/** Elección hecha en el perfil: sustituye a la que hubiera. `false` si ese idioma no se puede elegir. */
export function setLocale(deps: LocaleDeps, userId: string, value: string): boolean {
	const locale = storableLocaleOf(deps.enabledLocales(), value);
	if (locale === null) return false;
	deps.db.update(user).set({ locale }).where(eq(user.id, userId)).run();
	deps.logger.emit('accounts.locale.set', { reason: 'profile' });
	return true;
}
