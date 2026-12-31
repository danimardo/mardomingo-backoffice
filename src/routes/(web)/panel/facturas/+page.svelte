<script lang="ts">
	import * as cardHelp from '$lib/help/panel-cards';
	import * as panelHelp from '$lib/help/panel';
	import * as payHelp from '$lib/help/payments';
	// W30 · `/panel/facturas`: lista de facturas con fecha, tipo, número e importe. Vacío legítimo si la cuenta no tiene facturas.
	import { invoiceKindLabel } from '$lib/format/labels';
	import { formatDate } from '$lib/format/dates';
	import * as m from '$lib/paraglide/messages.js';
	import PageHeader from '$lib/components/layout/PageHeader.svelte';
	import DataTable from '$lib/components/ui/DataTable.svelte';
	import EmptyState from '$lib/components/ui/EmptyState.svelte';
	import Banner from '$lib/components/ui/Banner.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import Card from '$lib/components/ui/Card.svelte';
	import FilterBar from '$lib/components/ui/FilterBar.svelte';
	import FormGrid from '$lib/components/ui/FormGrid.svelte';
	import Pagination from '$lib/components/ui/Pagination.svelte';
	import Select from '$lib/components/ui/Select.svelte';
	import type { ActionData, PageData } from './$types';
	import { resolve } from '$app/paths';
	import { formatEuros } from '$lib/components/payments/format';
	import { FULL_INVOICE } from '$lib/shared/full-invoice';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	const rows = $derived(
		data.invoices.map((invoice) => [
			formatDate(invoice.date, data.formatTag),
			invoiceKindLabel(invoice.kind),
			invoice.number,
			formatEuros(invoice.amountEurCents, data.formatTag)
		])
	);
	const columns = $derived([
		{ key: 'date', label: m.invoices_col_date(), align: 'start' as const, ...data.headers.fecha },
		{ key: 'kind', label: m.invoices_col_kind(), align: 'start' as const, ...data.headers.tipo },
		{
			key: 'number',
			label: m.invoices_col_number(),
			align: 'start' as const,
			...data.headers.numero
		},
		{
			key: 'amount',
			label: m.invoices_col_amount(),
			align: 'end' as const,
			...data.headers.importe
		}
	]);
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

<FilterBar
	label={m.invoices_filters_legend()}
	applyLabel={m.invoices_apply()}
	action={resolve('/panel/facturas')}
>
	<Select
		id="filtro-tipo"
		help={panelHelp.kindFilterHelp()}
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
		help={panelHelp.orderHelp()}
		name="orden"
		label={m.invoices_order()}
		options={[
			{
				value: 'desc',
				label: data.column === 'fecha' ? m.invoices_order_desc() : m.table_order_desc()
			},
			{
				value: 'asc',
				label: data.column === 'fecha' ? m.invoices_order_asc() : m.table_order_asc()
			}
		]}
		value={data.filters.orden === 'asc' ? 'asc' : 'desc'}
	/>
	{#if data.column !== 'fecha'}
		<input type="hidden" name="columna" value={data.column} />
	{/if}
</FilterBar>

{#if rows.length > 0}
	<DataTable caption={m.invoices_caption()} {columns} {rows} />
	<Pagination
		current={data.pagination.page}
		total={data.pagination.pages}
		hrefFor={(page) => data.pagination.pageHrefs[page - 1] ?? ''}
	/>
{:else if data.filters.tipo !== ''}
	<Card
		help={cardHelp.invoicesNoMatchCardHelp()}
		helpId="facturas-sin-resultados"
		helpSubject={m.invoices_title()}
	>
		<p>{m.invoices_no_match()}</p>
	</Card>
{:else}
	<Card
		help={cardHelp.invoicesEmptyCardHelp()}
		helpId="facturas-vacio"
		helpSubject={m.invoices_title()}
	>
		<EmptyState variant="empty" />
	</Card>
{/if}

{#if FULL_INVOICE.offered && data.purchases.length > 0}
	<div class="request">
		<Card
			id="factura-completa"
			title={m.invoices_full_heading()}
			help={cardHelp.fullInvoiceCardHelp()}
		>
			<p>{m.invoices_full_intro()}</p>
			<form method="POST" action="?/solicitarFacturaCompleta">
				<FormGrid>
					<div data-span="6">
						<Select
							id="factura-compra"
							help={payHelp.paymentHelp()}
							name="paymentId"
							label={m.invoices_full_purchase()}
							options={data.purchases.map((purchase) => ({
								value: purchase.id,
								label: purchase.label
							}))}
							value={data.purchases[0]?.id ?? ''}
						/>
					</div>
					<div><Button type="submit" variant="secondary">{m.invoices_full_submit()}</Button></div>
				</FormGrid>
			</form>
		</Card>
	</div>
{/if}

<style>
	.request {
		margin-block-start: var(--space-5);
	}
</style>
