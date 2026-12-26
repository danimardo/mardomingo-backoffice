<script lang="ts">
	import { confirmHelp, reasonHelp } from '$lib/help/admin-common';
	import * as userHelp from '$lib/help/admin-users';
	// W37 · reembolso de una compra (T308; BE-FR-27; D01, D02). La vista previa no cambia nada; reembolsar exige la casilla de
	// confirmación. El administrador indica los créditos a retirar; el importe en euros solo se pide en compras reales.
	// Sin JavaScript funciona igual.
	import { ADMIN_FORMAT_TAG } from '$lib/shared/locale';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import PageHeader from '$lib/components/layout/PageHeader.svelte';
	import Banner from '$lib/components/ui/Banner.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import Card from '$lib/components/ui/Card.svelte';
	import Checkbox from '$lib/components/ui/Checkbox.svelte';
	import DetailList from '$lib/components/ui/DetailList.svelte';
	import FormGrid from '$lib/components/ui/FormGrid.svelte';
	import TextField from '$lib/components/ui/TextField.svelte';
	import { formatCredits, formatEuros } from '$lib/components/payments/format';
	import { REASON_MAX_LENGTH } from '$lib/schemas/common/reason';
	import * as m from '$lib/paraglide/messages.js';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();
	const errors = $derived<Readonly<Record<string, string>>>(form?.errors ?? {});
	const values = $derived<Readonly<Record<string, string>>>(form?.values ?? {});

	/** Texto de un error de campo. El servidor devuelve códigos concretos; `validation_invalid` queda como respaldo genérico. */
	function fieldErrorText(code: string | undefined): string {
		if (!code) return '';
		switch (code) {
			case 'validation_required':
				return m.validation_required();
			case 'reason_too_long':
				return m.validation_reason_too_long();
			case 'amount_invalid':
				return m.admin_refund_amount_invalid();
			case 'credits_invalid':
				return m.admin_refund_credits_invalid();
			case 'credits_zero':
				return m.admin_refund_credits_zero();
			default:
				return m.validation_invalid();
		}
	}
</script>

<svelte:head>
	<title>{m.admin_refund_title()}</title>
</svelte:head>

<PageHeader title={m.admin_refund_title()}>
	{#snippet actions()}
		<Button href={resolve(`/admin/usuarios/${page.params.userId ?? ''}`)} variant="ghost"
			>{m.admin_users_account_title()}</Button
		>
	{/snippet}
</PageHeader>

<div class="stack">
	<Card>
		<DetailList
			items={[
				{ label: m.payments_result_pack(), value: data.purchase.packName },
				{
					label: m.payments_result_price(),
					value: formatEuros(data.purchase.priceCents, ADMIN_FORMAT_TAG)
				},
				{
					label: m.payments_result_credits(),
					value: formatCredits(data.purchase.creditsMicro, ADMIN_FORMAT_TAG)
				}
			]}
		/>
	</Card>

	{#if form?.formError}
		<Banner level="critical">{m.admin_refund_error()}</Banner>
	{/if}

	{#if form?.preview}
		<Card id="vista-previa-reembolso" title={m.admin_refund_preview()}>
			{#if !form.preview.simulated}
				<p>{formatEuros(form.preview.refundEurCents, ADMIN_FORMAT_TAG)}</p>
			{/if}
			<p>
				{m.admin_refund_credits_withdrawn()}
				{formatCredits(form.preview.creditsToRemoveMicro, ADMIN_FORMAT_TAG)}
			</p>
		</Card>
	{/if}

	<Card>
		<form method="POST">
			<input type="hidden" name="clave" value={data.refundKey} />
			<FormGrid>
				{#if !data.purchase.simulated}
					<div data-span="3">
						<TextField
							id="importe"
							help={userHelp.refundAmountHelp()}
							name="importe"
							inputmode="numeric"
							value={values.importe ?? ''}
							label={m.admin_refund_amount_cents()}
							error={fieldErrorText(errors.importe)}
							required
						/>
					</div>
				{/if}
				<div data-span="3">
					<TextField
						id="creditos"
						help={userHelp.refundCreditsHelp()}
						name="creditos"
						inputmode="decimal"
						value={values.creditos ?? ''}
						label={m.admin_adjust_amount()}
						error={fieldErrorText(errors.creditos)}
						required
					/>
				</div>
				<div data-span={data.purchase.simulated ? '9' : '6'}>
					<TextField
						id="motivo"
						help={reasonHelp()}
						name="motivo"
						value={values.motivo ?? ''}
						label={m.admin_refund_reason()}
						error={fieldErrorText(errors.motivo)}
						required
						maxlength={REASON_MAX_LENGTH}
					/>
				</div>
				<div>
					<Checkbox
						id="confirmado"
						helpSubject={m.admin_refund_confirm()}
						help={confirmHelp()}
						name="confirmado"
						value="true">{m.admin_refund_confirm()}</Checkbox
					>
				</div>
				<div data-actions>
					<Button type="submit" formaction="?/previsualizarReembolso" variant="secondary"
						>{m.admin_refund_preview_submit()}</Button
					>
					<Button type="submit" formaction="?/reembolsar" variant="primary"
						>{m.admin_refund_submit()}</Button
					>
				</div>
			</FormGrid>
		</form>
	</Card>
</div>

<style>
	.stack {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--space-5);
	}
</style>
