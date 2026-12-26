// Moneda de la equivalencia orientativa guardada en la cuenta (BE-FR-122). Solo `accounts` escribe `user.currency`.
import { eq } from 'drizzle-orm';
import type { Db } from '$lib/server/db/client';
import { user } from './schema';

/** `null` es «según el navegador»; la lista de valores la valida quien llama (la acción de `/preferencias`). */
export function setCurrency(db: Db, userId: string, currency: string | null): void {
	db.update(user).set({ currency }).where(eq(user.id, userId)).run();
}
