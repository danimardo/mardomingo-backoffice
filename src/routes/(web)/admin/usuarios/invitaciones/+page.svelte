<script lang="ts">
	// `/admin/usuarios/invitaciones` (spec 009): estado de cada invitación. Orden y páginas por GET; sin JavaScript funciona igual.
	import { ADMIN_FORMAT_TAG } from '$lib/shared/locale';
	import { resolve } from '$app/paths';
	import PageHeader from '$lib/components/layout/PageHeader.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import Chip from '$lib/components/ui/Chip.svelte';
	import DataTable from '$lib/components/ui/DataTable.svelte';
	import EmptyState from '$lib/components/ui/EmptyState.svelte';
	import Pagination from '$lib/components/ui/Pagination.svelte';
	import {
		invitationStateLabel,
		invitationStateTone
	} from '$lib/components/admin/invitation-labels';
	import { formatCredits } from '$lib/format/credits';
	import { formatDateTime } from '$lib/format/dates';
	import * as m from '$lib/paraglide/messages.js';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const hrefFor = (order: string, direction: string, page: number): string =>
		`${resolve('/admin/usuarios/invitaciones')}?orden=${order}&dir=${direction}&pagina=${String(page)}`;

	function column(key: 'correo' | 'saldo' | 'estado' | 'fecha', label: string) {
		const active = data.order === key;
		return {
			key,
			label,
			sortHref: hrefFor(key, active && data.direction === 'asc' ? 'desc' : 'asc', 1),
			sort: !active
				? ('none' as const)
				: data.direction === 'asc'
					? ('ascending' as const)
					: ('descending' as const)
		};
	}

	const columns = $derived([
		column('correo', m.admin_invitations_email()),
		column('saldo', m.admin_invitations_credits()),
		column('estado', m.admin_invitations_state()),
		column('fecha', m.admin_invitations_created()),
		{ key: 'open', label: m.admin_invitations_col_detail() }
	]);
	const emailOf = (email: string | null): string => email ?? m.admin_invitations_email_erased();
	const rows = $derived(
		data.rows.map((row) => [
			emailOf(row.email),
			formatCredits(row.amountMicro, ADMIN_FORMAT_TAG),
			invitationStateLabel(row.state),
			formatDateTime(new Date(row.createdAt).toISOString(), ADMIN_FORMAT_TAG),
			m.admin_invitations_view()
		])
	);
</script>

<svelte:head>
	<title>{m.admin_invitations_title()}</title>
</svelte:head>

<PageHeader title={m.admin_invitations_title()} description={m.admin_invitations_list_intro()}>
	{#snippet actions()}
		<Button href={resolve('/admin/usuarios/invitar')} variant="primary"
			>{m.admin_invitations_new_title()}</Button
		>
	{/snippet}
</PageHeader>

{#if data.rows.length === 0}
	<EmptyState variant="empty" title={m.admin_invitations_empty()} />
{:else}
	<DataTable caption={m.admin_invitations_title()} hideCaption {columns} {rows}>
		{#snippet cell(value: string, key: string, index: number)}
			{@const row = data.rows[index]}
			{#if key === 'estado' && row}
				<Chip tone={invitationStateTone(row.state)}>{value}</Chip>
			{:else if key === 'open' && row}
				<a href={resolve(`/admin/usuarios/invitaciones/${row.id}`)}
					>{value}<span class="hidden"> {emailOf(row.email)}</span></a
				>
			{:else}
				<span class="wrap">{value}</span>
			{/if}
		{/snippet}
	</DataTable>
	<Pagination
		current={data.page}
		total={data.pages}
		hrefFor={(page: number) => hrefFor(data.order, data.direction, page)}
	/>
{/if}

<style>
	.wrap {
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
</style>
