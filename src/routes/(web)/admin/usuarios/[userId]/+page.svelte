<script lang="ts">
	import { confirmHelp, reasonHelp } from '$lib/help/admin-common';
	import * as userHelp from '$lib/help/admin-users';
	// W35 · `/admin/usuarios/[userId]`: ficha de la cuenta y sus acciones con confirmación (T306; BE-FR-50, BE-FR-18). Cada acción
	// destructiva se confirma con una casilla aparte y el motivo es obligatorio. Sin JavaScript funciona igual.
	import { ADMIN_FORMAT_TAG } from '$lib/shared/locale';
	import Avatar from '$lib/components/ui/Avatar.svelte';
	import Banner from '$lib/components/ui/Banner.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import { formatCredits, formatEuros } from '$lib/components/payments/format';
	import { formatDate, formatDateTime, formatLastValidDay } from '$lib/format/dates';
	import {
		bucketKindLabel,
		bucketSourceLabel,
		consumptionStatusLabel,
		invoiceKindLabel,
		movementTypeLabel,
		paymentStatusLabel
	} from '$lib/format/labels';
	import { resolve } from '$app/paths';
	import Checkbox from '$lib/components/ui/Checkbox.svelte';
	import { SvelteURLSearchParams } from 'svelte/reactivity';
	import Pagination from '$lib/components/ui/Pagination.svelte';
	import Select from '$lib/components/ui/Select.svelte';
	import TextField from '$lib/components/ui/TextField.svelte';
	import { REASON_MAX_LENGTH, reasonFieldOf } from '$lib/schemas/common/reason';
	import PageHeader from '$lib/components/layout/PageHeader.svelte';
	import Card from '$lib/components/ui/Card.svelte';
	import Chip from '$lib/components/ui/Chip.svelte';
	import DetailList from '$lib/components/ui/DetailList.svelte';
	import FilterBar from '$lib/components/ui/FilterBar.svelte';
	import * as m from '$lib/paraglide/messages.js';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	// UX-09: cada lista tiene su página en la URL; los enlaces conservan el rango de fechas y las demás páginas.
	function hrefFor(key: string, page: number): string {
		const params = new SvelteURLSearchParams(data.keep);
		params.set(key, String(page));
		return `?${params.toString()}`;
	}
	function totalOf(paging: { readonly page: number; readonly hasNext: boolean }): number {
		return paging.hasNext ? paging.page + 1 : paging.page;
	}

	type PreviewAction = 'bloquear' | 'desbloquear' | 'tester' | 'cerrarSesiones' | 'quitarFoto';
	function isPreviewAction(value: string): value is PreviewAction {
		return value in previewLabels;
	}
	const previewLabels: Record<PreviewAction, () => string> = {
		bloquear: m.admin_users_submit_block,
		desbloquear: m.admin_users_submit_unblock,
		tester: m.admin_users_submit_tester_on,
		cerrarSesiones: m.admin_users_submit_close,
		quitarFoto: m.admin_users_photo_remove
	};
	const errorText = $derived(
		form?.formError === 'CANNOT_BLOCK_SELF'
			? m.errors_cannot_block_self()
			: form?.formError
				? m.admin_users_error()
				: ''
	);
</script>

<svelte:head>
	<title>{m.admin_users_account_title()}</title>
</svelte:head>

<PageHeader
	title={m.admin_users_account_title()}
	description={`${data.account.email} · ${data.account.role}`}
>
	{#snippet actions()}
		<Chip tone={data.account.deleted ? 'muted' : data.account.banned ? 'bad' : 'ok'}
			>{data.account.deleted
				? m.admin_users_state_deleted()
				: data.account.banned
					? m.admin_users_state_blocked()
					: m.admin_users_state_active()}</Chip
		>
		<Button href={resolve('/admin/usuarios')} variant="ghost">{m.admin_users_title()}</Button>
	{/snippet}
</PageHeader>

{#if data.saved !== null}
	<p role="status">
		{m.admin_notice_saved()}
		<a href="{resolve('/admin/auditoria')}/{encodeURIComponent(data.saved)}"
			>{m.admin_notice_audit_link()}</a
		>
	</p>
{/if}
{#if data.account.banned}
	<Banner level="warning">
		{m.admin_users_state_blocked()}{data.account.banReason
			? `: ${m.admin_users_blocked_reason({ reason: data.account.banReason })}`
			: ''}
	</Banner>
{/if}
{#if errorText !== ''}
	<Banner level="critical">{errorText}</Banner>
{/if}

<div class="columns">
	<div class="column data">
		<Card id="saldo-cuenta" title={m.admin_account_balance_heading()}>
			<DetailList
				items={[
					{
						label: m.admin_account_balance_total(),
						value: formatCredits(data.balance.totalMicro, ADMIN_FORMAT_TAG)
					},
					{
						label: m.admin_account_balance_available(),
						value: formatCredits(data.balance.availableMicro, ADMIN_FORMAT_TAG)
					},
					{
						label: m.admin_account_balance_debt(),
						value: formatCredits(data.balance.debtMicro, ADMIN_FORMAT_TAG)
					}
				]}
			/>
			<p>
				<Button href={resolve(`/admin/usuarios/${data.account.id}/ajuste`)} variant="secondary"
					>{m.admin_account_adjust_link()}</Button
				>
			</p>
		</Card>

		<FilterBar label={m.movements_filters_legend()} applyLabel={m.movements_apply()}>
			<TextField
				id="ficha-desde"
				help={userHelp.fromHelp()}
				name="desde"
				label={m.movements_from_label()}
				value={data.filters.desde}
			/>
			<TextField
				id="ficha-hasta"
				help={userHelp.toHelp()}
				name="hasta"
				label={m.movements_to_label()}
				value={data.filters.hasta}
			/>
			<Select
				id="ficha-orden"
				help={userHelp.orderHelp()}
				name="orden"
				label={m.movements_order_label()}
				options={[
					{ value: 'desc', label: m.movements_order_desc() },
					{ value: 'asc', label: m.movements_order_asc() }
				]}
				value={data.filters.orden === 'asc' ? 'asc' : 'desc'}
			/>
		</FilterBar>

		<Card id="bolsas-cuenta" title={m.admin_account_buckets_heading()}>
			{#if data.buckets.length === 0}
				<p>{m.admin_account_buckets_empty()}</p>
			{:else}
				<ul>
					{#each data.buckets as row, index (index)}
						<li>
							{bucketKindLabel(row.kind)} · {bucketSourceLabel(row.source)} · {formatCredits(
								row.remainingMicro,
								ADMIN_FORMAT_TAG
							)} / {formatCredits(row.initialMicro, ADMIN_FORMAT_TAG)}{row.expiresAt
								? ` · ${m.admin_account_bucket_expires()} ${formatLastValidDay(row.expiresAt, ADMIN_FORMAT_TAG)}`
								: ''}{row.simulated ? ` · ${m.admin_account_payment_simulated()}` : ''}
						</li>
					{/each}
				</ul>
			{/if}
			<Pagination
				current={data.paging.bolsas.page}
				total={totalOf(data.paging.bolsas)}
				hrefFor={(page: number) => hrefFor('pag_bolsas', page)}
			/>
		</Card>
		<Card id="facturas-cuenta" title={m.admin_account_invoices_heading()}>
			{#if data.invoices.length === 0}
				<p>{m.admin_account_invoices_empty()}</p>
			{:else}
				<ul>
					{#each data.invoices as row (row.id)}
						<li>
							{row.number} · {invoiceKindLabel(row.kind)} · {formatDate(
								row.issuedAt,
								ADMIN_FORMAT_TAG
							)} · {formatEuros(row.amountEurCents, ADMIN_FORMAT_TAG)}
						</li>
					{/each}
				</ul>
			{/if}
			<Pagination
				current={data.paging.facturas.page}
				total={totalOf(data.paging.facturas)}
				hrefFor={(page: number) => hrefFor('pag_facturas', page)}
			/>
		</Card>
		<Card id="fiscal-cuenta" title={m.admin_account_fiscal_heading()}>
			<p>
				{data.fiscalProfile ? m.admin_account_fiscal_present() : m.admin_account_fiscal_absent()}
			</p>
		</Card>
		<Card id="pagos-cuenta" title={m.admin_account_payments_heading()}>
			{#if data.payments.length === 0}
				<p>{m.admin_account_payments_empty()}</p>
			{:else}
				<ul>
					{#each data.payments as row (row.id)}
						<li>
							{formatDateTime(row.createdAt, ADMIN_FORMAT_TAG)} · {paymentStatusLabel(row.status)} · {formatEuros(
								row.amountEurCents,
								ADMIN_FORMAT_TAG
							)}{row.simulated ? ` · ${m.admin_account_payment_simulated()}` : ''}
						</li>
					{/each}
				</ul>
			{/if}
			<Pagination
				current={data.paging.pagos.page}
				total={totalOf(data.paging.pagos)}
				hrefFor={(page: number) => hrefFor('pag_pagos', page)}
			/>
		</Card>
		<Card id="consumo-cuenta" title={m.admin_account_consumption_heading()}>
			{#if data.consumption.length === 0}
				<p>{m.admin_account_consumption_empty()}</p>
			{:else}
				<ul>
					{#each data.consumption as row, index (index)}
						<li>
							{formatDateTime(row.createdAt, ADMIN_FORMAT_TAG)} · {row.appId} · {row.operation} · {consumptionStatusLabel(
								row.status
							)} · {formatCredits(row.chargedMicro, ADMIN_FORMAT_TAG)}
						</li>
					{/each}
				</ul>
			{/if}
			<Pagination
				current={data.paging.consumo.page}
				total={totalOf(data.paging.consumo)}
				hrefFor={(page: number) => hrefFor('pag_consumo', page)}
			/>
		</Card>
		<Card id="movimientos-cuenta" title={m.admin_account_movements_heading()}>
			{#if data.movements.length === 0}
				<p>{m.admin_account_movements_empty()}</p>
			{:else}
				<ul>
					{#each data.movements as row, index (index)}
						<li>
							{formatDateTime(row.createdAt, ADMIN_FORMAT_TAG)} · {movementTypeLabel(row.type)} · {formatCredits(
								row.amountMicro,
								ADMIN_FORMAT_TAG
							)}
						</li>
					{/each}
				</ul>
			{/if}
			<Pagination
				current={data.paging.movimientos.page}
				total={totalOf(data.paging.movimientos)}
				hrefFor={(page: number) => hrefFor('pag_movimientos', page)}
			/>
		</Card>
	</div>

	<div class="column">
		{#if form?.preview}
			<Card id="vista-previa-ficha" title={m.admin_users_preview_title()}>
				<p>
					{isPreviewAction(form.preview.accion) ? previewLabels[form.preview.accion]() : ''} · {form
						.preview.subject} · {m.admin_users_reason()}:
					{form.preview.reason}
				</p>
				<p>{m.admin_users_preview_note()}</p>
				<form method="POST" action={`?/${form.preview.accion}`}>
					<input type="hidden" name="motivo" value={form.preview.reason} />
					<input type="hidden" name="on" value={form.preview.on} />
					<Checkbox
						id="confirmado-vista-previa-ficha"
						helpSubject={m.admin_users_confirm()}
						help={confirmHelp()}
						name="confirmado"
						value="true">{m.admin_users_confirm()}</Checkbox
					>
					<p><Button type="submit" variant="primary">{m.admin_users_preview_apply()}</Button></p>
				</form>
			</Card>
		{/if}

		{#if !data.account.deleted}
			{#if !data.account.banned}
				<Card id="bloquear" title={m.admin_users_block_heading()}>
					<p>{m.admin_users_block_intro()}</p>
					<form method="POST" action="?/bloquear">
						<input type="hidden" name="accion" value="bloquear" />
						<TextField
							id="motivo-bloqueo"
							help={reasonHelp()}
							name="motivo"
							label={m.admin_users_reason()}
							required
							maxlength={REASON_MAX_LENGTH}
							{...reasonFieldOf(form, 'bloquear')}
						/>
						<Checkbox
							id="confirmado-bloqueo"
							helpSubject={m.admin_users_confirm()}
							help={confirmHelp()}
							name="confirmado"
							value="true">{m.admin_users_confirm()}</Checkbox
						>
						<div class="buttons">
							<Button type="submit" variant="primary">{m.admin_users_submit_block()}</Button>
							<Button type="submit" formaction="?/previsualizar" variant="ghost"
								>{m.admin_users_preview_button()}</Button
							>
						</div>
					</form>
				</Card>
			{:else}
				<Card id="desbloquear" title={m.admin_users_unblock_heading()}>
					<form method="POST" action="?/desbloquear">
						<input type="hidden" name="accion" value="desbloquear" />
						<TextField
							id="motivo-desbloqueo"
							help={reasonHelp()}
							name="motivo"
							label={m.admin_users_reason()}
							required
							maxlength={REASON_MAX_LENGTH}
							{...reasonFieldOf(form, 'desbloquear')}
						/>
						<Checkbox
							id="confirmado-desbloqueo"
							helpSubject={m.admin_users_confirm()}
							help={confirmHelp()}
							name="confirmado"
							value="true">{m.admin_users_confirm()}</Checkbox
						>
						<div class="buttons">
							<Button type="submit" variant="primary">{m.admin_users_submit_unblock()}</Button>
							<Button type="submit" formaction="?/previsualizar" variant="ghost"
								>{m.admin_users_preview_button()}</Button
							>
						</div>
					</form>
				</Card>
			{/if}

			<Card id="foto-cuenta" title={m.admin_users_photo_heading()}>
				<Avatar
					size="large"
					initials={data.avatar.initials}
					src={data.avatar.version === null
						? null
						: `${resolve(`/admin/usuarios/${data.account.id}/foto`)}?v=${String(data.avatar.version)}`}
					alt={data.avatar.version === null
						? m.admin_users_photo_initials({ initials: data.avatar.initials })
						: m.admin_users_photo_alt()}
				/>
				{#if data.avatar.version === null}
					<p>{m.admin_users_photo_none()}</p>
				{:else}
					<p>{m.admin_users_photo_intro()}</p>
					<form method="POST" action="?/quitarFoto">
						<input type="hidden" name="accion" value="quitarFoto" />
						<TextField
							id="motivo-foto"
							help={reasonHelp()}
							name="motivo"
							label={m.admin_users_reason()}
							required
							maxlength={REASON_MAX_LENGTH}
							{...reasonFieldOf(form, 'quitarFoto')}
						/>
						<Checkbox
							id="confirmado-foto"
							helpSubject={m.admin_users_confirm()}
							help={confirmHelp()}
							name="confirmado"
							value="true">{m.admin_users_confirm()}</Checkbox
						>
						<div class="buttons">
							<Button type="submit" variant="secondary">{m.admin_users_photo_remove()}</Button>
							<Button type="submit" formaction="?/previsualizar" variant="ghost"
								>{m.admin_users_preview_button()}</Button
							>
						</div>
					</form>
				{/if}
			</Card>

			<Card id="tester" title={m.admin_users_tester_heading()}>
				<form method="POST" action="?/tester">
					<input type="hidden" name="accion" value="tester" />
					<input
						type="hidden"
						name="on"
						value={data.account.role.split(',').includes('tester') ? 'false' : 'true'}
					/>
					<TextField
						id="motivo-tester"
						help={reasonHelp()}
						name="motivo"
						label={m.admin_users_reason()}
						required
						maxlength={REASON_MAX_LENGTH}
						{...reasonFieldOf(form, 'tester')}
					/>
					<Checkbox
						id="confirmado-tester"
						helpSubject={m.admin_users_confirm()}
						help={confirmHelp()}
						name="confirmado"
						value="true">{m.admin_users_confirm()}</Checkbox
					>
					<div class="buttons">
						<Button type="submit" variant="secondary">
							{data.account.role.split(',').includes('tester')
								? m.admin_users_submit_tester_off()
								: m.admin_users_submit_tester_on()}
						</Button>
						<Button type="submit" formaction="?/previsualizar" variant="ghost"
							>{m.admin_users_preview_button()}</Button
						>
					</div>
				</form>
			</Card>

			<Card id="sesiones" title={m.admin_users_sessions_heading()}>
				<form method="POST" action="?/cerrarSesiones">
					<input type="hidden" name="accion" value="cerrarSesiones" />
					<TextField
						id="motivo-sesiones"
						help={reasonHelp()}
						name="motivo"
						label={m.admin_users_reason()}
						required
						maxlength={REASON_MAX_LENGTH}
						{...reasonFieldOf(form, 'cerrarSesiones')}
					/>
					<Checkbox
						id="confirmado-sesiones"
						helpSubject={m.admin_users_confirm()}
						help={confirmHelp()}
						name="confirmado"
						value="true">{m.admin_users_confirm()}</Checkbox
					>
					<div class="buttons">
						<Button type="submit" variant="secondary">{m.admin_users_submit_close()}</Button>
						<Button type="submit" formaction="?/previsualizar" variant="ghost"
							>{m.admin_users_preview_button()}</Button
						>
					</div>
				</form>
			</Card>
		{/if}
	</div>
</div>

<style>
	.columns {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-start;
		gap: var(--space-5);
	}

	.column {
		display: grid;
		flex: 1 1 18rem;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--space-5);
		min-width: 0;
	}

	.column.data {
		flex: 1.6 1 24rem;
	}

	ul {
		margin: 0;
		padding: 0;
		list-style: none;
	}

	li {
		padding-block: var(--space-2);
		border-top: 1px solid var(--border-subtle);
		overflow-wrap: anywhere;
	}

	li:first-child {
		border-top: none;
	}

	form {
		display: grid;
		/* Sin esto la columna crece hasta el ancho propio del campo de texto y desborda a 320 px. */
		grid-template-columns: minmax(0, 1fr);
		gap: var(--space-3);
	}

	.buttons {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-2);
	}
</style>
