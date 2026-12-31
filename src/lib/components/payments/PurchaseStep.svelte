<script lang="ts">
	import FieldHelp from '$lib/components/ui/FieldHelp.svelte';
	import * as cardHelp from '$lib/help/panel-cards';
	import * as payHelp from '$lib/help/payments';
	// Paso de confirmación de la compra (W20): paquete, precio con IVA incluido, renuncia al desistimiento sin premarcar,
	// factura completa opcional y envío único (`aria-busy` mientras se procesa, sin doble envío). En escritorio, el resumen
	// del paquete a un lado y el formulario al otro; en móvil, el resumen arriba.
	// La factura completa solo sale con `offerFullInvoice`; la página lo toma de `$lib/shared/full-invoice`.
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import * as m from '$lib/paraglide/messages.js';
	import Button from '$lib/components/ui/Button.svelte';
	import Checkbox from '$lib/components/ui/Checkbox.svelte';
	import Notice from '$lib/components/ui/Notice.svelte';
	import BillingFields from './BillingFields.svelte';
	import { creditsPluralCount } from '$lib/format/credits';
	import {
		bonusCreditsMicro,
		formatApprox,
		formatCredits,
		formatEuros,
		formatCreditsPerEuro,
		type ApproxAmount
	} from './format';

	interface Pack {
		readonly id: string;
		readonly name: string;
		readonly nameLang?: string | undefined;
		readonly priceCents: number;
		readonly creditsMicro: number;
		readonly bonusPct?: number;
		readonly approx?: ApproxAmount | null;
	}

	let {
		pack,
		intentId,
		waiverVersion,
		billing,
		errors = {},
		formError = '',
		offerFullInvoice = false,
		formatTag
	}: {
		pack: Pack;
		intentId: string;
		waiverVersion: string | null;
		billing: { values?: Record<string, string | undefined> };
		errors?: Readonly<Record<string, string>>;
		formError?: string;
		/** Muestra la casilla de factura completa y sus datos fiscales (BE-FR-74). */
		offerFullInvoice?: boolean;
		formatTag: string;
	} = $props();

	let wantsFullInvoice = $state(false);
	const billingErrored = $derived(Object.keys(errors).some((key) => key !== 'waiverAccepted'));
	let submitting = $state(false);
	const bonusPct = $derived(pack.bonusPct ?? 0);
	const bonusMicro = $derived(bonusCreditsMicro(pack.creditsMicro, bonusPct));
</script>

<div class="layout">
	<section class="summary" aria-labelledby="resumen-titulo" data-surface="solid">
		<div class="eyebrow-row">
			<p class="eyebrow">{m.payments_selected_label()}</p>
			<FieldHelp
				id="resumen"
				subject={m.payments_selected_label()}
				help={cardHelp.purchaseCardHelp()}
			/>
		</div>
		<div class="head">
			<h2 id="resumen-titulo" lang={pack.nameLang}>{pack.name}</h2>
			{#if bonusPct > 0}
				<span class="bonus">{m.payments_pack_bonus_pill({ percent: String(bonusPct) })}</span>
			{/if}
		</div>
		<p class="credits">
			<span class="amount">{formatCredits(pack.creditsMicro, formatTag)}</span>
			<span class="unit">{m.payments_pack_unit()}</span>
		</p>

		<dl class="rows">
			<div>
				<dt>{m.payments_summary_credits()}</dt>
				<dd>
					{m.payments_pack_credits({
						count: creditsPluralCount(pack.creditsMicro),
						credits: formatCredits(pack.creditsMicro, formatTag)
					})}
				</dd>
			</div>
			{#if bonusMicro > 0}
				<div class="gift">
					<dt>{m.payments_summary_bonus()}</dt>
					<dd>
						+{m.payments_pack_credits({
							count: creditsPluralCount(bonusMicro),
							credits: formatCredits(bonusMicro, formatTag)
						})}
					</dd>
				</div>
			{/if}
			<div>
				<dt>{m.payments_summary_rate()}</dt>
				<dd>{formatCreditsPerEuro(pack.priceCents, pack.creditsMicro, formatTag)}</dd>
			</div>
			<div class="total">
				<dt>{m.payments_summary_total()}</dt>
				<dd>{formatEuros(pack.priceCents, formatTag)}</dd>
			</div>
		</dl>
		<p class="vat">{m.payments_vat_included()}</p>
		{#if pack.approx}
			<p class="vat">{formatApprox(pack.approx, formatTag)}</p>
			<p class="vat">{m.currency_checkout_note()}</p>
		{/if}
		<p class="change">
			<a href={resolve('/panel/comprar')}>{m.payments_back_to_packs()}</a>
		</p>
	</section>

	<form
		class="confirm"
		method="POST"
		action="?/comprar&paquete={pack.id}"
		use:enhance={() => {
			submitting = true;
			return async ({ update }) => {
				await update();
				submitting = false;
			};
		}}
	>
		<input type="hidden" name="packId" value={pack.id} />
		<input type="hidden" name="intentId" value={intentId} />
		<input type="hidden" name="waiverVersion" value={waiverVersion ?? ''} />

		<h2>{m.payments_confirm_title()}</h2>

		{#if formError}
			<Notice tone="danger">
				<p>{m.payments_error_form({ code: formError })}</p>
			</Notice>
		{/if}

		<Checkbox
			id="waiver-accepted"
			helpSubject={m.help_subject_waiver()}
			help={payHelp.waiverHelp()}
			name="waiverAccepted"
			error={errors.waiverAccepted ?? ''}
		>
			{m.payments_waiver_label()}
		</Checkbox>

		{#if offerFullInvoice}
			<Checkbox
				id="want-full-invoice"
				helpSubject={m.help_subject_full_invoice()}
				help={payHelp.fullInvoiceHelp()}
				name="wantsFullInvoice"
				bind:checked={wantsFullInvoice}
			>
				{m.payments_full_invoice_label()}
			</Checkbox>

			<!-- Sin JavaScript el bloque queda plegado, pero sus campos se envían igual: se puede abrir a mano. -->
			<details open={wantsFullInvoice || billingErrored}>
				<summary>{m.payments_billing_summary()}</summary>
				<BillingFields values={billing.values ?? {}} {errors} />
			</details>
		{/if}

		<div class="cta">
			<Button type="submit" variant="primary" busy={submitting} disabled={submitting}>
				{m.payments_submit({ price: formatEuros(pack.priceCents, formatTag) })}
			</Button>
		</div>
	</form>
</div>

<style>
	.eyebrow-row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-2);
		margin-block-end: var(--space-2);
	}

	.eyebrow-row > :global(.field-help) {
		margin-inline: 0 -12px;
	}

	.layout {
		display: grid;
		gap: var(--space-8);
		align-items: start;
	}

	@media (min-width: 52rem) {
		.layout {
			grid-template-columns: minmax(0, 20rem) minmax(0, 1fr);
		}

		.summary {
			position: sticky;
			top: var(--space-24);
		}
	}

	/* Paso de compra: superficie opaca (principio XIII; Historias 16.3), sin cristal. */
	.summary {
		display: flex;
		flex-direction: column;
		padding: var(--space-8) var(--space-6) var(--space-6);
		background: var(--surface-solid-card);
		border: 2px solid var(--color-accent);
		border-radius: var(--radius-xl);
		box-shadow: var(--shadow-card-selected), var(--shadow-card-hero);
		font-variant-numeric: tabular-nums;
	}

	.eyebrow {
		margin: 0;
		font-size: var(--font-size-xs);
		font-weight: var(--font-weight-control);
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: var(--color-text-secondary);
	}

	.head {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-2);
	}

	.summary h2 {
		margin: 0;
		font-size: var(--font-size-lg);
		font-weight: var(--font-weight-title);
	}

	.bonus {
		padding: var(--space-1) var(--space-3);
		border-radius: 999px;
		background: var(--color-success-soft);
		color: var(--text-success);
		font-size: var(--font-size-xs);
		font-weight: var(--font-weight-control);
	}

	.credits {
		display: flex;
		flex-direction: column;
		margin: var(--space-4) 0 var(--space-6);
	}

	.amount {
		font-size: clamp(2.5rem, 6vw, 3.25rem);
		font-weight: var(--font-weight-title);
		line-height: 1;
		letter-spacing: -0.03em;
	}

	.unit {
		margin-top: var(--space-1);
		font-size: var(--font-size-sm);
		color: var(--color-text-secondary);
	}

	.rows {
		display: grid;
		gap: var(--space-2);
		margin: 0;
	}

	.rows div {
		display: flex;
		justify-content: space-between;
		gap: var(--space-4);
		font-size: var(--font-size-sm);
	}

	.rows dt {
		color: var(--color-text-secondary);
	}

	.rows dd {
		margin: 0;
		text-align: right;
	}

	.rows .gift dd {
		color: var(--text-success);
		font-weight: var(--font-weight-control);
	}

	.rows .total {
		align-items: baseline;
		margin-top: var(--space-2);
		padding-top: var(--space-4);
		border-top: 1px solid var(--border-subtle);
	}

	.rows .total dt {
		color: var(--color-text-primary);
		font-weight: var(--font-weight-control);
	}

	.rows .total dd {
		font-size: var(--font-size-2xl);
		font-weight: var(--font-weight-title);
	}

	.vat {
		margin: var(--space-1) 0 0;
		font-size: var(--font-size-xs);
		color: var(--color-text-secondary);
		text-align: right;
	}

	.change {
		margin: var(--space-6) 0 0;
		font-size: var(--font-size-sm);
	}

	.change a {
		display: inline-flex;
		align-items: center;
		min-height: 44px;
	}

	.confirm {
		display: grid;
		gap: var(--space-5);
		padding: var(--space-8) var(--space-6);
		border: 1px solid var(--border-subtle);
		border-radius: var(--radius-xl);
		background: var(--surface-solid-card);
	}

	.confirm h2 {
		margin: 0;
		font-size: var(--font-size-xl);
		font-weight: var(--font-weight-title);
	}

	details summary {
		padding-block: var(--space-3);
		cursor: pointer;
		font-weight: var(--font-weight-control);
	}

	.cta {
		display: grid;
		padding-top: var(--space-2);
	}
</style>
