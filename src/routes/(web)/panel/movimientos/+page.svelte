<script lang="ts">
	import * as panelHelp from '$lib/help/panel';
	// W22 · `/panel/movimientos`: lista de movimientos con filtro GET (sin JavaScript), paginación que conserva los filtros y
	// exportación con los mismos filtros (W23). Vacío legítimo y «sin coincidencias» por separado (UX-09).
	import { formatCredits } from '$lib/format/credits';
	import { resolve } from '$app/paths';
	import { movementTypeLabel } from '$lib/format/labels';
	import { formatDate } from '$lib/format/dates';
	import * as m from '$lib/paraglide/messages.js';
	import PageHeader from '$lib/components/layout/PageHeader.svelte';
	import Banner from '$lib/components/ui/Banner.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import DataTable from '$lib/components/ui/DataTable.svelte';
	import EmptyState from '$lib/components/ui/EmptyState.svelte';
	import FilterBar from '$lib/components/ui/FilterBar.svelte';
	import Pagination from '$lib/components/ui/Pagination.svelte';
	import Select from '$lib/components/ui/Select.svelte';
	import TextField from '$lib/components/ui/TextField.svelte';
	import { queryOfFilters } from '$lib/schemas/common/filters';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	// Los créditos llegan convertidos de micro-créditos; se formatean con la regla de BE-FR-22.
	const creditsText = (credits: number): string =>
		formatCredits(Math.round(credits * 1_000_000), data.formatTag);
	const rows = $derived(
		data.rows.map((row) => [
			formatDate(row.date, data.formatTag),
			movementTypeLabel(row.type),
			creditsText(row.credits),
			row.appName
		])
	);
	const columns = $derived([
		{ key: 'date', label: m.movements_col_date(), align: 'start' as const, ...data.headers?.fecha },
		{ key: 'type', label: m.movements_col_type(), align: 'start' as const, ...data.headers?.tipo },
		{
			key: 'credits',
			label: m.movements_col_credits(),
			align: 'end' as const,
			...data.headers?.creditos
		},
		{ key: 'app', label: m.movements_col_app(), align: 'start' as const }
	]);
	const hrefFor = (page: number): string =>
		data.filters === null
			? ''
			: `${resolve('/panel/movimientos')}${queryOfFilters(data.filters, page, data.column)}`;
</script>

<svelte:head>
	<title>{m.movements_title()}</title>
</svelte:head>

<PageHeader title={m.movements_title()} />

{#if Object.keys(data.errors).length > 0}
	<Banner level="critical">{m.movements_filter_error()}</Banner>
{/if}

<FilterBar
	label={m.movements_filters_legend()}
	applyLabel={m.movements_apply()}
	action={resolve('/panel/movimientos')}
>
	<TextField
		id="filtro-desde"
		help={panelHelp.fromHelp()}
		name="desde"
		label={m.movements_from_label()}
		value={data.echo.desde ?? ''}
		inputmode="numeric"
		autocomplete="off"
		width="short"
		hint={m.movements_hint()}
		error={data.errors.desde ?? ''}
	/>
	<TextField
		id="filtro-hasta"
		help={panelHelp.toHelp()}
		name="hasta"
		label={m.movements_to_label()}
		value={data.echo.hasta ?? ''}
		inputmode="numeric"
		autocomplete="off"
		width="short"
		error={data.errors.hasta ?? ''}
	/>
	<Select
		id="filtro-app"
		help={panelHelp.appFilterHelp()}
		name="app"
		label={m.movements_app_label()}
		options={[{ value: '', label: m.movements_app_all() }, ...data.appOptions]}
		value={data.filters?.app ?? ''}
	/>
	<Select
		id="filtro-orden"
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

{#if data.exportHref !== null}
	<p><Button href={data.exportHref} variant="secondary">{m.movements_export()}</Button></p>
{/if}

{#if rows.length > 0}
	<DataTable caption={m.movements_caption()} {columns} {rows} />
	{#if data.pagination !== null}
		<Pagination
			current={data.pagination.page}
			total={data.pagination.hasNext ? data.pagination.page + 1 : data.pagination.page}
			{hrefFor}
		/>
	{/if}
{:else if Object.keys(data.errors).length === 0}
	<EmptyState
		variant={data.applied ? 'no-match' : 'empty'}
		filter={[data.echo.desde ?? '', data.echo.hasta ?? ''].join(' ').trim()}
	/>
{/if}
