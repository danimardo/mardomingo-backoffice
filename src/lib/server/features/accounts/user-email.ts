// Email e idioma de la cuenta para los avisos de otras funcionalidades (T254). Solo lee `user`: `accounts` es la única dueña de ese email.
import { eq } from 'drizzle-orm';
import type { Db } from '$lib/server/db/client';
import { user } from './schema';

/** App desde la que se creó la cuenta (BE-FR-64 CA2), o `null` si no hay ninguna. */
export function signupAppIdOf(db: Db, userId: string): string | null {
	return (
		db.select({ appId: user.signupAppId }).from(user).where(eq(user.id, userId)).get()?.appId ??
		null
	);
}

/** A quién se escribe y en qué idioma (BE-FR-121). */
export interface Recipient {
	readonly to: string;
	readonly locale: string | null;
}

export function recipientOf(db: Db, userId: string): Recipient | null {
	return (
		db
			.select({ to: user.email, locale: user.locale })
			.from(user)
			.where(eq(user.id, userId))
			.get() ?? null
	);
}
