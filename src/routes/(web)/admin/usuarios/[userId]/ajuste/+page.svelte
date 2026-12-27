<script lang="ts">
	import { confirmHelp, reasonHelp } from '$lib/help/admin-common';
	import * as userHelp from '$lib/help/admin-users';
	// W36 · `/admin/usuarios/[userId]/ajuste`: ajuste de saldo con vista previa y confirmación (T307; BE-FR-18, D-16). La vista previa no
	// cambia nada; ajustarSaldo exige la casilla de confirmación. Sin JavaScript funciona igual.
	import { ADMIN_FORMAT_TAG } from '$lib/shared/locale';
	import Banner from '$lib/components/ui/Banner.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import Checkbox from '$lib/components/ui/Checkbox.svelte';
	import Select from '$lib/components/ui/Select.svelte';
	import TextField from '$lib/components/ui/TextField.svelte';
	import { formatCredits, formatEuros } from '$lib/components/payments/format';
	import { REASON_MAX_LENGTH } from '$lib/schemas/common/reason';
	import { resolve } from '$app/paths';
	import PageHeader from '$lib/components/layout/PageHeader.svelte';
	import Card from '$lib/components/ui/Card.svelte';
	import Chip from '$lib/components/ui/Chip.svelte';
	import DetailList from '$lib/components/ui/DetailList.svelte';
	import FormGrid from '$lib/components/ui/FormGrid.svelte';
	import * as m from '$lib/paraglide/messages.js';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();
	// La página se recarga entera tras cada acción: se vuelven a pintar los valores enviados para no pedirlos otra vez.
	const values = $derived<Readonly<Record<string, string>>>(
		form && 'values' in form ? form.values : { tipo: 'credit', bolsa: 'free' }
	);
	const errors = $derived<Readonly<Record<string, string>>>(form?.errors ?? {});

	/** Texto de un error de campo. El servidor devuelve códigos concretos; `validation_invalid` queda como respaldo genérico. */
	function fieldErrorText(code: string | undefined): string {
		if (!code) return '';
		switch (code) {
			case 'validation_required':
				return m.validation_required();
			case 'amount_invalid':
				return m.admin_adjust_amount_invalid();
			case 'amount_over_max':
				return m.admin_adjust_amount_max();
			case 'amount_exceeds_available':
				return m.admin_adjust_amount_exceeds_available();
			case 'amount_exceeds_kind':
				return m.admin_adjust_amount_exceeds_kind();
			case 'expiry_invalid':
				return m.admin_adjust_expiry_invalid();
			case 'expiry_past':
				return m.admin_adjust_expiry_past();
			case 'expiry_too_far':
				return m.admin_adjust_expiry_too_far();
			case 'reason_too_long':
				return m.validation_reason_too_long();
			default:
				return m.validation_invalid();
		}
	}
</script>

<svelte:head>
	<title>{m.admin_adjust_title()}</title>
</svelte:head>

<PageHeader title={m.admin_adjust_title()} description={data.account.email}>
	{#snippet actions()}
		{#if data.account.banned}
			<Chip tone="bad">{m.admin_users_state_blocked()}</Chip>
		{/if}
		<Button href={resolve(`/admin/usuarios/${data.account.id}`)} variant="ghost"
			>{m.admin_users_account_title()}</Button
		>
	{/snippet}
</PageHeader>

<Card>
	<DetailList
		items={[
			{
				label: m.admin_account_balance_total(),
				value: formatCredits(data.balance.totalMicro, ADMIN_FORMAT_TAG)
			},
			{
				label: m.admin_account_balance_debt(),
				value: formatCredits(data.balance.debtMicro, ADMIN_FORMAT_TAG)
			},
			{
				label: `${m.panel_balance_available()} · ${m.admin_adjust_free()}`,
				value: formatCredits(data.adjustable.freeMicro, ADMIN_FORMAT_TAG)
			},
			{
				label: `${m.panel_balance_available()} · ${m.admin_adjust_paid()}`,
				value: formatCredits(data.adjustable.paidMicro, ADMIN_FORMAT_TAG)
			}
		]}
	/>
</Card>

{#if form?.formError}
	<Banner level="critical"
		>{form.formError === 'BLOCKED_ACCOUNT_CREDIT'
			? m.admin_adjust_blocked()
			: m.admin_adjust_error()}</Banner
	>
{/if}

{#if form?.preview}
	<Card id="vista-previa" title={m.admin_adjust_preview_submit()}>
		<DetailList
			items={[
				...(form.preview.eurCents !== null
					? [
							{
								label: m.panel_balance_eur(),
								value: formatEuros(form.preview.eurCents, ADMIN_FORMAT_TAG)
							}
						]
					: []),
				{
					label: m.admin_adjust_before(),
					value: formatCredits(form.preview.balanceBeforeMicro, ADMIN_FORMAT_TAG)
				},
				{
					label: m.admin_adjust_after(),
					value: formatCredits(form.preview.balanceAfterMicro, ADMIN_FORMAT_TAG)
				},
				{
					label: m.admin_adjust_debt_settled(),
					value: formatCredits(form.preview.debtSettledMicro, ADMIN_FORMAT_TAG)
				}
			]}
		/>
	</Card>
{/if}

<Card>
	<p>{m.admin_adjust_intro()}</p>
	<form method="POST">
		<input type="hidden" name="clave" value={data.adjustmentKey} />
		<FormGrid>
			<div data-span="3">
				<TextField
					id="cantidad"
					help={userHelp.adjustAmountHelp()}
					name="cantidad"
					inputmode="numeric"
					autocomplete="off"
					width="medium"
					value={values.cantidad ?? ''}
					label={m.admin_adjust_amount()}
					hint={m.admin_adjust_amount_hint()}
					error={fieldErrorText(errors.amountCredits)}
					required
				/>
			</div>
			<div data-span="3">
				<Select
					id="tipo"
					help={userHelp.adjustTypeHelp()}
					name="tipo"
					value={values.tipo ?? 'credit'}
					label={m.admin_adjust_type()}
					options={[
						{ value: 'credit', label: m.admin_adjust_credit() },
						{ value: 'debit', label: m.admin_adjust_debit() }
					]}
				/>
			</div>
			<div data-span="3">
				<Select
					id="bolsa"
					help={userHelp.adjustKindHelp()}
					name="bolsa"
					value={values.bolsa ?? 'free'}
					label={m.admin_adjust_kind()}
					options={[
						{ value: 'free', label: m.admin_adjust_free() },
						{ value: 'paid', label: m.admin_adjust_paid() }
					]}
				/>
			</div>
			<div data-span="3">
				<TextField
					id="vence"
					help={userHelp.adjustExpiresHelp()}
					name="vence"
					value={values.vence ?? ''}
					label={m.admin_adjust_expires()}
					hint="AAAA-MM-DD"
					error={fieldErrorText(errors.vence)}
				/>
			</div>
			<div data-span="9">
				<TextField
					id="motivo"
					help={reasonHelp()}
					name="motivo"
					value={values.motivo ?? ''}
					label={m.admin_adjust_reason()}
					error={fieldErrorText(errors.motivo)}
					maxlength={REASON_MAX_LENGTH}
					required
				/>
			</div>
			<div data-span="3" data-align="end">
				<Checkbox
					id="confirmado"
					helpSubject={m.admin_adjust_confirm()}
					help={confirmHelp()}
					name="confirmado"
					value="true">{m.admin_adjust_confirm()}</Checkbox
				>
			</div>
			<div data-actions>
				<Button type="submit" formaction="?/previsualizarAjuste" variant="secondary"
					>{m.admin_adjust_preview_submit()}</Button
				>
				<Button type="submit" formaction="?/ajustarSaldo" variant="primary"
					>{m.admin_adjust_apply_submit()}</Button
				>
			</div>
		</FormGrid>
	</form>
</Card>
