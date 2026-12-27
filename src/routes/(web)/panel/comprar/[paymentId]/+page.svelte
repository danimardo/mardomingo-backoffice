<script lang="ts">
	import * as cardHelp from '$lib/help/panel-cards';
	// W21 · resultado de la compra: paquete, precio con IVA incluido, créditos, saldo nuevo y, si se repitió, el aviso (UX-05).
	import { resolve } from '$app/paths';
	import * as m from '$lib/paraglide/messages.js';
	import PageHeader from '$lib/components/layout/PageHeader.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import Card from '$lib/components/ui/Card.svelte';
	import DetailList from '$lib/components/ui/DetailList.svelte';
	import Notice from '$lib/components/ui/Notice.svelte';
	import { formatCredits, formatEuros } from '$lib/components/payments/format';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
	const vatCents = $derived(data.purchase.vatCents);
</script>

<svelte:head>
	<title>{m.payments_result_title()}</title>
</svelte:head>

<PageHeader title={m.payments_result_title()} />

{#if data.repeated}
	<Notice tone="info">
		<p>{m.payments_repeated()}</p>
	</Notice>
{/if}

<Card help={cardHelp.receiptCardHelp()} helpId="compra" helpSubject={m.payments_result_title()}>
	<DetailList
		items={[
			{
				label: m.payments_result_pack(),
				value: data.purchase.packName,
				valueLang: data.purchase.packNameLang
			},
			{
				label: m.payments_result_price(),
				value: m.payments_price_with_vat({
					price: formatEuros(data.purchase.priceCents, data.formatTag),
					vat: formatEuros(vatCents, data.formatTag)
				})
			},
			{
				label: m.payments_result_credits(),
				value: formatCredits(data.purchase.creditsMicro, data.formatTag)
			},
			{
				label: m.payments_result_balance(),
				value: formatCredits(data.balanceMicro, data.formatTag)
			},
			...(data.purchase.simulated
				? [{ label: m.payments_result_mode(), value: m.payments_result_simulated() }]
				: [])
		]}
	/>
	<div class="action">
		<Button href={resolve('/panel')} variant="primary">{m.payments_back_to_account()}</Button>
	</div>
</Card>
