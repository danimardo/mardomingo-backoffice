<script lang="ts">
	import * as reportHelp from '$lib/help/admin-reports';
	// W46 · `/admin/auditoria`: lista de la auditoría con filtros GET y paginación (T303; BE-FR-55). Sin JavaScript funciona igual.
	import { resolve } from '$app/paths';
	import Button from '$lib/components/ui/Button.svelte';
	import DataTable from '$lib/components/ui/DataTable.svelte';
	import TextField from '$lib/components/ui/TextField.svelte';
	import PageHeader from '$lib/components/layout/PageHeader.svelte';
	import FilterBar from '$lib/components/ui/FilterBar.svelte';
	import EmptyState from '$lib/components/ui/EmptyState.svelte';
	import * as m from '$lib/paraglide/messages.js';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const rows = $derived(
		data.rows.map((row) => [
			new Date(row.createdAt).toLocaleString('es-ES'),
			row.action,
			row.entity,
			row.reason ?? '',
			row.id
		])
	);
	const columns = $derived([
		{
			key: 'date',
			label: m.admin_audit_col_date(),
			align: 'start' as const,
			...data.headers.fecha
		},
		{
			key: 'action',
			label: m.admin_audit_col_action(),
			align: 'start' as const,
			...data.headers.accion
		},
		{
			key: 'entity',
			label: m.admin_audit_col_entity(),
			align: 'start' as const,
			...data.headers.entidad
		},
		{ key: 'reason', label: m.admin_audit_col_reason(), align: 'start' as const },
		{ key: 'detail', label: m.admin_audit_col_detail(), align: 'start' as const }
	]);
</script>

<svelte:head>
	<title>{m.admin_audit_title()}</title>
</svelte:head>

<PageHeader title={m.admin_audit_title()} description={m.admin_audit_intro()} />

<FilterBar
	id="paginacion"
	label={m.admin_audit_filters_legend()}
	applyLabel={m.admin_audit_filter_submit()}
	variant="primary"
	action={resolve('/admin/auditoria')}
>
	<TextField
		id="filtro-entidad"
		help={reportHelp.auditEntityHelp()}
		name="entidad"
		label={m.admin_audit_filter_entity()}
		value={data.filters.entidad}
		autocomplete="off"
		width="medium"
	/>
	<TextField
		id="filtro-accion"
		help={reportHelp.auditActionHelp()}
		name="accion"
		label={m.admin_audit_filter_action()}
		value={data.filters.accion}
		autocomplete="off"
		width="medium"
	/>
	<TextField
		id="filtro-desde"
		help={reportHelp.fromHelp()}
		name="desde"
		type="date"
		label={m.admin_audit_filter_from()}
		value={data.filters.desde}
		autocomplete="off"
		width="medium"
	/>
	<TextField
		id="filtro-hasta"
		help={reportHelp.toHelp()}
		name="hasta"
		type="date"
		label={m.admin_audit_filter_to()}
		value={data.filters.hasta}
		autocomplete="off"
		width="medium"
	/>
	{#if data.sort.column !== 'fecha' || data.sort.order !== 'desc'}
		<input type="hidden" name="columna" value={data.sort.column} />
		<input type="hidden" name="orden" value={data.sort.order} />
	{/if}
</FilterBar>

{#if data.rows.length === 0}
	<EmptyState variant="empty" title={m.admin_audit_empty()} />
{:else}
	<DataTable caption={m.admin_audit_title()} hideCaption {columns} {rows}>
		{#snippet cell(value: string, key: string)}
			{#if key === 'detail'}
				<a class="mono" href={resolve(`/admin/auditoria/${value}`)}>{value}</a>
			{:else if key === 'action'}
				<span class="mono">{value}</span>
			{:else}
				{value}
			{/if}
		{/snippet}
	</DataTable>
	<nav class="pager" aria-label={m.admin_audit_title()}>
		{#if data.pagination.hasPrevious}
			<Button type="submit" form="paginacion" name="pagina" value={String(data.pagination.page - 1)}
				>{m.admin_audit_previous()}</Button
			>
		{/if}
		<span>{m.admin_audit_page({ page: String(data.pagination.page) })}</span>
		{#if data.pagination.hasNext}
			<Button type="submit" form="paginacion" name="pagina" value={String(data.pagination.page + 1)}
				>{m.admin_audit_next()}</Button
			>
		{/if}
	</nav>
{/if}

<style>
	.mono {
		font-family: var(--font-mono);
		font-size: var(--font-size-sm);
		overflow-wrap: anywhere;
	}

	.pager {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--space-3);
	}
</style>
