<script lang="ts">
	import * as userHelp from '$lib/help/admin-users';
	// W34 · `/admin/usuarios`: búsqueda de cuentas por email o id, con paginación (T306; BE-FR-50). Filtro GET; sin JavaScript funciona igual.
	import { ADMIN_FORMAT_TAG } from '$lib/shared/locale';
	import { resolve } from '$app/paths';
	import Button from '$lib/components/ui/Button.svelte';
	import TextField from '$lib/components/ui/TextField.svelte';
	import PageHeader from '$lib/components/layout/PageHeader.svelte';
	import FilterBar from '$lib/components/ui/FilterBar.svelte';
	import DataTable from '$lib/components/ui/DataTable.svelte';
	import EmptyState from '$lib/components/ui/EmptyState.svelte';
	import Chip from '$lib/components/ui/Chip.svelte';
	import { formatDate } from '$lib/format/dates';
	import * as m from '$lib/paraglide/messages.js';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	function stateOf(row: { banned: boolean; deleted: boolean }): string {
		if (row.deleted) return m.admin_users_state_deleted();
		return row.banned ? m.admin_users_state_blocked() : m.admin_users_state_active();
	}

	const columns = $derived([
		{ key: 'email', label: m.admin_users_col_email(), ...data.headers.email },
		{ key: 'role', label: m.admin_users_col_role(), ...data.headers.rol },
		{ key: 'state', label: m.admin_users_col_state(), ...data.headers.estado },
		{ key: 'created', label: m.admin_users_col_created(), ...data.headers.alta },
		{ key: 'open', label: m.admin_users_col_open() }
	]);
	const rows = $derived(
		data.rows.map((row) => [
			row.email,
			row.role,
			stateOf(row),
			formatDate(new Date(row.createdAt).toISOString(), ADMIN_FORMAT_TAG),
			m.admin_users_open()
		])
	);
</script>

<svelte:head>
	<title>{m.admin_users_title()}</title>
</svelte:head>

<PageHeader title={m.admin_users_title()} description={m.admin_users_intro()}>
	{#snippet actions()}
		<Button href={resolve('/admin/usuarios/invitaciones')} variant="ghost"
			>{m.admin_invitations_title()}</Button
		>
		<Button href={resolve('/admin/usuarios/invitar')} variant="primary"
			>{m.admin_invitations_new_title()}</Button
		>
	{/snippet}
</PageHeader>

<FilterBar
	id="busqueda-form"
	label={m.admin_users_search_label()}
	applyLabel={m.admin_users_search_submit()}
	variant="primary"
	action={resolve('/admin/usuarios')}
>
	<TextField
		id="busqueda"
		help={userHelp.searchHelp()}
		name="q"
		label={m.admin_users_search_label()}
		value={data.q}
	/>
	<!-- El orden viaja con la búsqueda y la paginación (BE-FR-116). -->
	{#if data.sort.column !== 'alta' || data.sort.order !== 'desc'}
		<input type="hidden" name="columna" value={data.sort.column} />
		<input type="hidden" name="orden" value={data.sort.order} />
	{/if}
</FilterBar>

{#if data.rows.length === 0}
	<EmptyState variant="no-match" title={m.admin_users_empty()} />
{:else}
	<DataTable caption={m.admin_users_title()} hideCaption {columns} {rows}>
		{#snippet cell(value: string, key: string, index: number)}
			{@const row = data.rows[index]}
			{#if key === 'email' && row}
				<a class="email" href={resolve(`/admin/usuarios/${row.id}`)}>{value}</a>
			{:else if key === 'state' && row}
				<Chip tone={row.deleted ? 'muted' : row.banned ? 'bad' : 'ok'}>{value}</Chip>
			{:else if key === 'open' && row}
				<a href={resolve(`/admin/usuarios/${row.id}`)}
					>{value}<span class="hidden"> {row.email}</span></a
				>
			{:else}
				{value}
			{/if}
		{/snippet}
	</DataTable>
	<nav class="pager" aria-label={m.admin_users_title()}>
		{#if data.pagination.hasPrevious}
			<Button
				type="submit"
				form="busqueda-form"
				name="pagina"
				value={String(data.pagination.page - 1)}>{m.admin_users_previous()}</Button
			>
		{/if}
		<span>{m.admin_users_page({ page: String(data.pagination.page) })}</span>
		{#if data.pagination.hasNext}
			<Button
				type="submit"
				form="busqueda-form"
				name="pagina"
				value={String(data.pagination.page + 1)}>{m.admin_users_next()}</Button
			>
		{/if}
	</nav>
{/if}

<style>
	/* Emails largos sin espacios: se parten para no desbordar el ancho del móvil (UX-13, T357). */
	.email {
		overflow-wrap: anywhere;
	}

	.hidden {
		position: absolute;
		inline-size: 1px;
		block-size: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}

	.pager {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--space-3);
	}
</style>
