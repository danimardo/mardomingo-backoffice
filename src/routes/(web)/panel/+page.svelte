<script lang="ts">
	import * as cardHelp from '$lib/help/panel-cards';
	// `/panel` (W18): saldo y desglose, bolsas con su caducidad, bienvenida, aviso de saldo bajo, documentos pendientes y soporte.
	import { resolve } from '$app/paths';
	import { formatDate } from '$lib/format/dates';
	import * as m from '$lib/paraglide/messages.js';
	import CurrencyForm from '$lib/components/layout/CurrencyForm.svelte';
	import PageHeader from '$lib/components/layout/PageHeader.svelte';
	import Banner from '$lib/components/ui/Banner.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import DataTable from '$lib/components/ui/DataTable.svelte';
	import BalanceCard from '$lib/components/credits/BalanceCard.svelte';
	import OnboardingCard from '$lib/components/accounts/OnboardingCard.svelte';
	import PendingAcceptancesBanner from '$lib/components/legal/PendingAcceptancesBanner.svelte';
	import AnnouncementsBanner from '$lib/components/notifications/AnnouncementsBanner.svelte';
	import { formatCredits } from '$lib/components/payments/format';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	function documentLabel(document: string): string {
		switch (document) {
			case 'terms':
				return m.panel_doc_terms();
			case 'privacy':
				return m.panel_doc_privacy();
			default:
				return m.panel_doc_aup();
		}
	}

	const documentsFailed = $derived(
		form?.errors.documents !== undefined && form.errors.documents !== ''
	);
	const pendingItems = $derived(
		data.pendingAcceptances.map((item) => ({ ...item, label: documentLabel(item.document) }))
	);

	const bucketRows = $derived(
		data.buckets.map((bucket) => [
			bucket.kind === 'free' ? m.panel_bucket_free() : m.panel_bucket_paid(),
			formatCredits(bucket.remainingMicro, data.formatTag),
			bucket.expiresOn === null
				? m.panel_bucket_no_expiry()
				: formatDate(bucket.expiresOn, data.formatTag),
			bucket.simulated ? m.panel_bucket_simulated() : ''
		])
	);
	const bucketColumns = [
		{
			key: 'kind',
			label: m.panel_bucket_col_kind(),
			align: 'start' as const,
			help: cardHelp.bucketKindHelp()
		},
		{ key: 'credits', label: m.panel_bucket_col_credits(), align: 'end' as const },
		{
			key: 'expires',
			label: m.panel_bucket_col_expires(),
			align: 'start' as const,
			help: cardHelp.bucketExpiresHelp()
		},
		{
			key: 'simulated',
			label: m.panel_bucket_col_mode(),
			align: 'start' as const,
			help: cardHelp.bucketModeHelp()
		}
	];
</script>

<svelte:head>
	<title>{m.panel_title()}</title>
</svelte:head>

<PageHeader title={m.panel_title()} description={m.panel_signed_as({ email: data.email })}>
	{#snippet actions()}
		<Button href={resolve('/logout')} variant="ghost">{m.accounts_logout_action()}</Button>
	{/snippet}
</PageHeader>

<div class="columns">
	<div class="main">
		<BalanceCard
			formatTag={data.formatTag}
			totalMicro={data.balance.totalMicro}
			reservedMicro={data.balance.reservedMicro}
			availableMicro={data.balance.availableMicro}
			debtMicro={data.balance.debtMicro}
			eurCents={data.balance.eurCents}
			eurApprox={data.balance.eurApprox}
		/>
		{#if data.currencyForm !== null}
			<CurrencyForm {...data.currencyForm} formatTag={data.formatTag} />
		{/if}
		{#if data.onboarding !== null}
			<OnboardingCard {...data.onboarding} />
		{/if}
		<div class="buttons">
			<Button href={resolve('/panel/comprar')} variant="primary">{m.payments_title()}</Button>
			<Button href={resolve('/panel/consumo')} variant="secondary">{m.consumption_title()}</Button>
		</div>
		{#if data.welcome.status === 'none'}
			<p>{m.panel_welcome_none()}</p>
		{/if}
		{#if data.lowBalance.isBelow}
			<Banner level="warning">{m.panel_low_balance()}</Banner>
		{/if}
		{#if data.buckets.length === 0}
			<p>{m.panel_buckets_empty()}</p>
		{:else}
			<DataTable caption={m.panel_buckets_caption()} columns={bucketColumns} rows={bucketRows} />
		{/if}
	</div>

	<aside class="side">
		<AnnouncementsBanner items={data.announcements} />
		<PendingAcceptancesBanner items={pendingItems} failed={documentsFailed} />
	</aside>
</div>

<p>{m.panel_support({ email: data.supportEmail })}</p>

<style>
	/* Saldo a la izquierda; avisos y documentos pendientes en la columna lateral (RD-FR-14). En móvil, una sola columna. */
	.columns {
		display: grid;
		grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
		gap: var(--space-6);
		align-items: start;
	}

	.main,
	.side {
		display: grid;
		gap: var(--space-4);
		min-width: 0;
	}

	.buttons {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-3);
	}

	@media (max-width: 43.75rem) {
		.columns {
			grid-template-columns: minmax(0, 1fr);
		}
	}
</style>
