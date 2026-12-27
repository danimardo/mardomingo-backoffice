<script lang="ts">
	import * as cardHelp from '$lib/help/panel-cards';
	import * as panelHelp from '$lib/help/panel';
	// W24 · `/panel/consumo`: operaciones de IA de la cuenta con su estado y los créditos cobrados. Filtro GET sin JavaScript.
	import { formatCredits } from '$lib/format/credits';
	import { resolve } from '$app/paths';
	import { consumptionStatusLabel } from '$lib/format/labels';
	import { formatDate } from '$lib/format/dates';
	import * as m from '$lib/paraglide/messages.js';
	import PageHeader from '$lib/components/layout/PageHeader.svelte';
	import Banner from '$lib/components/ui/Banner.svelte';
	import DataTable from '$lib/components/ui/DataTable.svelte';
	import EmptyState from '$lib/components/ui/EmptyState.svelte';
	import Pagination from '$lib/components/ui/Pagination.svelte';
	import Select from '$lib/components/ui/Select.svelte';
	import TextField from '$lib/components/ui/TextField.svelte';
	import Card from '$lib/components/ui/Card.svelte';
	import FilterBar from '$lib/components/ui/FilterBar.svelte';
	import { queryOfFilters } from '$lib/schemas/common/filters';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	// Los créditos llegan convertidos de micro-créditos; se formatean con la regla de BE-FR-22.
	const creditsText = (credits: number): string =>
		formatCredits(Math.round(credits * 1_000_000), data.formatTag);
	const rows = $derived(
		data.rows.map((row) => [
			formatDate(row.date, data.formatTag),
			row.appName,
			row.operation,
			consumptionStatusLabel(row.status),
			creditsText(row.credits)
		])
	);
	const columns = $derived([
		{
			key: 'date',
			label: m.consumption_col_date(),
			align: 'start' as const,
			...data.headers?.fecha
		},
		{ key: 'app', label: m.consumption_col_app(), align: 'start' as const },
		{ key: 'operation', label: m.consumption_col_operation(), align: 'start' as const },
		{
			key: 'status',
			label: m.consumption_col_status(),
			align: 'start' as const,
			...data.headers?.estado
		},
		{
			key: 'credits',
			label: m.consumption_col_credits(),
			align: 'end' as const,
			...data.headers?.creditos
		}
	]);
	const hrefFor = (page: number): string =>
		data.filters === null
			? ''
			: `${resolve('/panel/consumo')}${queryOfFilters(data.filters, page, data.column)}`;
</script>

<svelte:head>
	<title>{m.consumption_title()}</title>
</svelte:head>

<PageHeader title={m.consumption_title()} />

{#if Object.keys(data.errors).length > 0}
	<Banner level="critical">{m.movements_filter_error()}</Banner>
{/if}

<FilterBar
	label={m.movements_filters_legend()}
	applyLabel={m.movements_apply()}
	action={resolve('/panel/consumo')}
>
	<TextField
		id="consumo-desde"
		help={panelHelp.fromHelp()}
		name="desde"
		label={m.movements_from_label()}
		value={data.echo.desde}
		inputmode="numeric"
		autocomplete="off"
		width="short"
		error={data.errors.desde ?? ''}
	/>
	<TextField
		id="consumo-hasta"
		help={panelHelp.toHelp()}
		name="hasta"
		label={m.movements_to_label()}
		value={data.echo.hasta}
		inputmode="numeric"
		autocomplete="off"
		width="short"
		error={data.errors.hasta ?? ''}
	/>
	<Select
		id="consumo-app"
		help={panelHelp.appFilterHelp()}
		name="app"
		label={m.movements_app_label()}
		options={[{ value: '', label: m.movements_app_all() }, ...(data.appOptions ?? [])]}
		value={data.filters?.app ?? ''}
	/>
	<Select
		id="consumo-orden"
		help={panelHelp.orderHelp()}
		name="orden"
		label={m.movements_order_label()}
		options={[
			// Con otra columna de orden, «más reciente» no tendría sentido.
			{
				value: 'desc',
				label: data.column === null ? m.movements_order_desc() : m.table_order_desc()
			},
			{ value: 'asc', label: data.column === null ? m.movements_order_asc() : m.table_order_asc() }
		]}
		value={data.filters?.orden === 'asc' ? 'asc' : 'desc'}
	/>
	{#if data.column !== null}
		<input type="hidden" name="columna" value={data.column} />
	{/if}
</FilterBar>

{#if rows.length > 0}
	<DataTable caption={m.consumption_caption()} {columns} {rows}>
		{#snippet cell(value: string, key: string)}
			<span class={key === 'date' ? 'date' : undefined}>{value}</span>
		{/snippet}
	</DataTable>
	{#if data.pagination !== null}
		<Pagination
			current={data.pagination.page}
			total={data.pagination.hasNext ? data.pagination.page + 1 : data.pagination.page}
			{hrefFor}
		/>
	{/if}
{:else if Object.keys(data.errors).length === 0}
	<Card
		help={cardHelp.consumptionEmptyCardHelp()}
		helpId="consumo-vacio"
		helpSubject={m.consumption_title()}
	>
		<EmptyState
			variant={data.applied ? 'no-match' : 'empty'}
			filter={[data.echo.desde, data.echo.hasta].join(' ').trim()}
		/>
	</Card>
{/if}

<style>
	.date {
		white-space: nowrap;
	}
</style>
