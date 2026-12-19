// Motivo de un rechazo por saldo (spec 002, LV-FR-06; B-07). Puro. Con 16 peticiones en vuelo, un 402 puede ser transitorio
// (el saldo alcanza, pero lo reservan otras peticiones del mismo trabajo) o definitivo (se acabó el saldo): quien llama
// decide si espera o pausa sin consultar nada más.

export type BalanceReason = 'balance' | 'reserve' | 'debt';

export function balanceReasonOf(input: {
	readonly reason: 'debt_open' | 'insufficient_balance';
	readonly totalMicro: number;
	readonly reservedMicro: number;
	readonly requiredMicro: number;
}): BalanceReason {
	if (input.reason === 'debt_open') return 'debt';
	// Hay saldo para la petición, pero está retenido por otras reservas: al liberarse, cabría.
	if (input.reservedMicro > 0 && input.totalMicro >= input.requiredMicro) return 'reserve';
	return 'balance';
}
