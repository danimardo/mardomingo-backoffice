<script lang="ts">
	// W20 · `/panel/comprar`: lista de paquetes o paso de confirmación; «Próximamente» si la compra no está disponible (UX-06).
	import * as m from '$lib/paraglide/messages.js';
	import Chip from '$lib/components/ui/Chip.svelte';
	import { creditsPluralCount, formatCredits } from '$lib/format/credits';
	import CurrencyForm from '$lib/components/layout/CurrencyForm.svelte';
	import PageHeader from '$lib/components/layout/PageHeader.svelte';
	import ComingSoonNotice from '$lib/components/payments/ComingSoonNotice.svelte';
	import PackList from '$lib/components/payments/PackList.svelte';
	import PurchaseStep from '$lib/components/payments/PurchaseStep.svelte';
	import { FULL_INVOICE } from '$lib/shared/full-invoice';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();
	const errors = $derived<Readonly<Record<string, string>>>(form?.errors ?? {});
	const formError = $derived(form?.formError ?? '');
</script>

<svelte:head>
	<title>{m.payments_title()}</title>
</svelte:head>

<PageHeader title={m.payments_title()}>
	{#snippet actions()}
		<Chip
			>{m.payments_balance({
				count: creditsPluralCount(data.balanceMicro),
				credits: formatCredits(data.balanceMicro, data.formatTag)
			})}</Chip
		>
	{/snippet}
</PageHeader>

{#if !data.availability.canPurchase}
	<ComingSoonNotice />
{:else if data.selected !== null && data.intentId !== null}
	<PurchaseStep
		formatTag={data.formatTag}
		pack={data.selected}
		intentId={data.intentId}
		waiverVersion={data.waiverText.version}
		billing={data.billingProfile}
		{errors}
		{formError}
		offerFullInvoice={FULL_INVOICE.offered}
	/>
{:else}
	<PackList packs={data.packs} formatTag={data.formatTag} />
{/if}

{#if data.availability.canPurchase && data.currencyForm !== null}
	<div class="currency-choice">
		<CurrencyForm {...data.currencyForm} formatTag={data.formatTag} />
	</div>
{/if}

<style>
	.currency-choice {
		margin-block-start: var(--space-8);
	}
</style>
