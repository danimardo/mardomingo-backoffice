<script lang="ts">
	// W46 · `/admin/auditoria`: lista de la auditoría con filtros GET y paginación (T303; BE-FR-55). Sin JavaScript funciona igual.
	import { resolve } from '$app/paths';
	import Button from '$lib/components/ui/Button.svelte';
	import DataTable from '$lib/components/ui/DataTable.svelte';
	import TextField from '$lib/components/ui/TextField.svelte';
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
	const columns = [
		{ key: 'date', label: m.admin_audit_col_date(), align: 'start' as const },
		{ key: 'action', label: m.admin_audit_col_action(), align: 'start' as const },
		{ key: 'entity', label: m.admin_audit_col_entity(), align: 'start' as const },
		{ key: 'reason', label: m.admin_audit_col_reason(), align: 'start' as const },
		{ key: 'detail', label: m.admin_audit_col_detail(), align: 'start' as const }
	];
</script>

<svelte:head>
	<title>{m.admin_audit_title()}</title>
</svelte:head>

<h1>{m.admin_audit_title()}</h1>
<p>{m.admin_audit_intro()}</p>

<form id="paginacion" method="GET" action={resolve('/admin/auditoria')}>
	<fieldset>
		<legend>{m.admin_audit_filters_legend()}</legend>
		<TextField
			id="filtro-entidad"
			name="entidad"
			label={m.admin_audit_filter_entity()}
			value={data.filters.entidad}
			autocomplete="off"
			width="medium"
		/>
		<TextField
			id="filtro-accion"
			name="accion"
			label={m.admin_audit_filter_action()}
			value={data.filters.accion}
			autocomplete="off"
			width="medium"
		/>
		<TextField
			id="filtro-desde"
			name="desde"
			type="date"
			label={m.admin_audit_filter_from()}
			value={data.filters.desde}
			autocomplete="off"
			width="medium"
		/>
		<TextField
			id="filtro-hasta"
			name="hasta"
			type="date"
			label={m.admin_audit_filter_to()}
			value={data.filters.hasta}
			autocomplete="off"
			width="medium"
		/>
		<Button type="submit" variant="primary">{m.admin_audit_filter_submit()}</Button>
	</fieldset>
</form>

{#if data.rows.length === 0}
	<p>{m.admin_audit_empty()}</p>
{:else}
	<DataTable caption={m.admin_audit_title()} {columns} {rows} />
	<nav aria-label={m.admin_audit_title()}>
		{#if data.pagination.hasPrevious}
			<button
				type="submit"
				form="paginacion"
				name="pagina"
				value={String(data.pagination.page - 1)}
			>
				{m.admin_audit_previous()}
			</button>
		{/if}
		<span>{m.admin_audit_page({ page: String(data.pagination.page) })}</span>
		{#if data.pagination.hasNext}
			<button
				type="submit"
				form="paginacion"
				name="pagina"
				value={String(data.pagination.page + 1)}
			>
				{m.admin_audit_next()}
			</button>
		{/if}
	</nav>
{/if}
