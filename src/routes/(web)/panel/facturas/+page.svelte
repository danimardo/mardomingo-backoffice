<script lang="ts">
	// W30 · `/panel/facturas`: lista de facturas con fecha, tipo, número e importe. Vacío legítimo si la cuenta no tiene facturas.
	import * as m from '$lib/paraglide/messages.js';
	import PageHeader from '$lib/components/layout/PageHeader.svelte';
	import DataTable from '$lib/components/ui/DataTable.svelte';
	import EmptyState from '$lib/components/ui/EmptyState.svelte';
	import Banner from '$lib/components/ui/Banner.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import Pagination from '$lib/components/ui/Pagination.svelte';
	import Select from '$lib/components/ui/Select.svelte';
	import type { ActionData, PageData } from './$types';
	import { resolve } from '$app/paths';
	import { formatEuros } from '$lib/components/payments/format';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	function kindLabel(kind: string): string {
		switch (kind) {
			case 'full':
				return m.invoices_kind_full();
			case 'corrective':
				return m.invoices_kind_corrective();
			default:
				return m.invoices_kind_simplified();
		}
	}

	const rows = $derived(
		data.invoices.map((invoice) => [
			invoice.date,
			kindLabel(invoice.kind),
			invoice.number,
			formatEuros(invoice.amountEurCents)
		])
	);
	const columns = [
		{ key: 'date', label: m.invoices_col_date(), align: 'start' as const },
		{ key: 'kind', label: m.invoices_col_kind(), align: 'start' as const },
		{ key: 'number', label: m.invoices_col_number(), align: 'start' as const },
		{ key: 'amount', label: m.invoices_col_amount(), align: 'end' as const }
	];
</script>

<svelte:head>
	<title>{m.invoices_title()}</title>
</svelte:head>

<PageHeader title={m.invoices_title()} />

{#if data.requested}
	<Banner level="info">{m.invoices_full_requested()}</Banner>
{/if}
{#if form?.formError === 'BILLING_PROFILE_INCOMPLETE'}
	<Banner level="critical">
		{m.invoices_billing_incomplete()}
		<a href={resolve('/panel/perfil')}>{m.invoices_billing_link()}</a>
	</Banner>
{/if}

<form method="GET" action={resolve('/panel/facturas')}>
	<fieldset>
		<legend>{m.invoices_filters_legend()}</legend>
		<Select
			id="filtro-tipo"
			name="tipo"
			label={m.invoices_kind_filter()}
			options={[
				{ value: '', label: m.invoices_kind_all() },
				{ value: 'full', label: m.invoices_kind_full() },
				{ value: 'simplified', label: m.invoices_kind_simplified() },
				{ value: 'corrective', label: m.invoices_kind_corrective() }
			]}
			value={data.filters.tipo}
		/>
		<Select
			id="filtro-orden"
			name="orden"
			label={m.invoices_order()}
			options={[
				{ value: 'desc', label: m.invoices_order_desc() },
				{ value: 'asc', label: m.invoices_order_asc() }
			]}
			value={data.filters.orden === 'asc' ? 'asc' : 'desc'}
		/>
		<Button type="submit" variant="primary">{m.invoices_apply()}</Button>
	</fieldset>
</form>

{#if rows.length > 0}
	<DataTable caption={m.invoices_caption()} {columns} {rows} />
	<Pagination
		current={data.pagination.page}
		total={data.pagination.pages}
		hrefFor={(page) => data.pagination.pageHrefs[page - 1] ?? ''}
	/>
{:else if data.filters.tipo !== ''}
	<p>{m.invoices_no_match()}</p>
{:else}
	<EmptyState variant="empty" />
{/if}

{#if data.purchases.length > 0}
	<section aria-labelledby="factura-completa">
		<h2 id="factura-completa">{m.invoices_full_heading()}</h2>
		<p>{m.invoices_full_intro()}</p>
		<form method="POST" action="?/solicitarFacturaCompleta">
			<Select
				id="factura-compra"
				name="paymentId"
				label={m.invoices_full_purchase()}
				options={data.purchases.map((purchase) => ({ value: purchase.id, label: purchase.label }))}
				value={data.purchases[0]?.id ?? ''}
			/>
			<p><Button type="submit" variant="secondary">{m.invoices_full_submit()}</Button></p>
		</form>
	</section>
{/if}
