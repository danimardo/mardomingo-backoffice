// Saldo de regalo (spec 009; IN-FR-020; R-04, R-12). Puro. Una bolsa gratuita exige fecha de caducidad en la base: «sin
// caducidad» se guarda como un instante centinela, que las lecturas traducen a `null` con `expiryOrNull`.
import { addDays, civilDateOf, madridMidnight } from '$lib/shared/dates';
import { toEpochMs, type EpochMs } from '$lib/shared/time';

export const NO_EXPIRY_MS: EpochMs = toEpochMs(Date.UTC(9999, 11, 31));

/** Caducidad del regalo: hasta el final del día de Madrid `days` días después de `now`; `null`, sin caducidad. */
export function giftExpiryOf(now: EpochMs, days: number | null): EpochMs {
	if (days === null) return NO_EXPIRY_MS;
	return madridMidnight(addDays(civilDateOf(now), days + 1));
}

/** `null` si la bolsa no caduca (es de pago o lleva el centinela). */
export function expiryOrNull<T extends number>(expiresAt: T | null): T | null {
	return expiresAt === null || expiresAt >= NO_EXPIRY_MS ? null : expiresAt;
}
