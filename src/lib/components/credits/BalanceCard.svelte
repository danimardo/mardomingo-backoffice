<script lang="ts">
	// Saldo del panel (W18; T261; BE-FR-49.1). Tarjeta de cristal (T458; Historias 16.3: tarjeta de saldo), con alternativa
	// opaca con las preferencias del dispositivo. Solo texto corto y cifras sobre ella; sin anidar otro cristal.
	import * as m from '$lib/paraglide/messages.js';
	import { formatCredits, formatEuros } from '$lib/components/payments/format';

	interface Props {
		readonly totalMicro: number;
		readonly reservedMicro: number;
		readonly availableMicro: number;
		readonly debtMicro: number;
		readonly eurCents: number | null;
	}

	let { totalMicro, reservedMicro, availableMicro, debtMicro, eurCents }: Props = $props();
</script>

<section class="balance-card" aria-labelledby="saldo-titulo" data-surface="glass">
	<h2 id="saldo-titulo">{m.panel_balance_heading()}</h2>
	<dl class="balance">
		<dt>{m.panel_balance_total()}</dt>
		<dd>{formatCredits(totalMicro)}</dd>
		<dt>{m.panel_balance_reserved()}</dt>
		<dd>{formatCredits(reservedMicro)}</dd>
		<dt>{m.panel_balance_eur()}</dt>
		<dd>{eurCents === null ? m.panel_balance_eur_unavailable() : formatEuros(eurCents)}</dd>
		<dt>{m.panel_balance_available()}</dt>
		<dd>{formatCredits(availableMicro)}</dd>
		{#if debtMicro > 0}
			<dt>{m.panel_balance_debt()}</dt>
			<dd>{formatCredits(debtMicro)}</dd>
		{/if}
	</dl>
</section>

<style>
	.balance-card {
		padding: var(--space-6);
		background: var(--gradient-card-hero);
		border: 1px solid var(--border-subtle);
		border-radius: var(--radius-xl);
		box-shadow: var(--shadow-card-hero);
		backdrop-filter: blur(var(--blur-card)) saturate(var(--material-saturate));
		-webkit-backdrop-filter: blur(var(--blur-card)) saturate(var(--material-saturate));
	}

	.balance-card h2 {
		margin-block-start: 0;
	}

	@supports not (backdrop-filter: blur(1px)) {
		.balance-card {
			background: var(--surface-solid-card);
		}
	}

	.balance {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		gap: 0.4rem 1rem;
		font-variant-numeric: tabular-nums;
	}
	.balance dt,
	.balance dd {
		margin: 0;
		overflow-wrap: anywhere;
	}
</style>
