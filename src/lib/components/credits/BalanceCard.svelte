<script lang="ts">
	import * as cardHelp from '$lib/help/panel-cards';
	// Saldo del panel (W18; T261; BE-FR-49.1; rediseño 004, T029). El saldo disponible es la pieza principal (`BalanceHero`,
	// cristal con alternativa opaca); el total, lo reservado, el equivalente en euros y la deuda son cifras secundarias.
	import * as m from '$lib/paraglide/messages.js';
	import {
		formatApprox,
		formatCredits,
		formatEuros,
		type ApproxAmount
	} from '$lib/components/payments/format';
	import BalanceHero from '$lib/components/ui/BalanceHero.svelte';
	import StatCard from '$lib/components/ui/StatCard.svelte';

	interface Props {
		readonly totalMicro: number;
		readonly reservedMicro: number;
		readonly availableMicro: number;
		readonly debtMicro: number;
		readonly eurCents: number | null;
		/** El saldo en euros, en la moneda de la persona (orientativo). */
		readonly eurApprox?: ApproxAmount | null;
		readonly formatTag: string;
	}

	let {
		totalMicro,
		reservedMicro,
		availableMicro,
		debtMicro,
		eurCents,
		eurApprox = null,
		formatTag
	}: Props = $props();
</script>

<BalanceHero
	label={m.panel_balance_heading()}
	amount={formatCredits(availableMicro, formatTag)}
	secondary={m.panel_balance_available()}
	help={cardHelp.balanceCardHelp()}
>
	{#snippet stats()}
		<StatCard
			label={m.panel_balance_total()}
			value={formatCredits(totalMicro, formatTag)}
			help={cardHelp.totalHelp()}
			helpId="saldo-total"
		/>
		<StatCard
			label={m.panel_balance_reserved()}
			value={formatCredits(reservedMicro, formatTag)}
			help={cardHelp.reservedHelp()}
			helpId="saldo-reservado"
		/>
		<StatCard
			label={m.panel_balance_eur()}
			help={cardHelp.eurHelp()}
			helpId="saldo-euros"
			value={eurCents === null
				? m.panel_balance_eur_unavailable()
				: formatEuros(eurCents, formatTag)}
			hint={eurApprox === null ? '' : formatApprox(eurApprox, formatTag)}
		/>
		{#if debtMicro > 0}
			<StatCard
				label={m.panel_balance_debt()}
				value={formatCredits(debtMicro, formatTag)}
				help={cardHelp.debtHelp()}
				helpId="saldo-deuda"
			/>
		{/if}
	{/snippet}
</BalanceHero>
