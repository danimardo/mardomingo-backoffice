// `details` de `INSUFFICIENT_BALANCE` y código de la reserva rechazada (api-v1 §9.2; spec 002, LV-FR-06). Una sola forma para
// chat, transcripción e imagen: lo que ya había (`requiredMicro`, `availableMicro`) y, además, saldo total, reservado,
// deuda y el motivo (`balance`, `reserve` o `debt`).
import type { ReserveOutcome } from '$lib/server/features/credits';

type Rejected = Extract<ReserveOutcome, { readonly ok: false }>;

export function reserveRejection(failure: Rejected): {
	readonly code: 'DAILY_FREE_LIMIT_REACHED' | 'INSUFFICIENT_BALANCE';
	readonly details: Readonly<Record<string, unknown>>;
} {
	if (failure.reason === 'daily_free_limit')
		return { code: 'DAILY_FREE_LIMIT_REACHED', details: {} };
	return {
		code: 'INSUFFICIENT_BALANCE',
		details: {
			...(failure.requiredMicro !== undefined
				? { requiredMicro: failure.requiredMicro, availableMicro: failure.availableMicro }
				: {}),
			totalMicro: failure.totalMicro,
			reservedMicro: failure.reservedMicro,
			debtMicro: failure.debtMicro,
			reason: failure.balanceReason
		}
	};
}
