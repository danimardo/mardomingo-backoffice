<script lang="ts">
	import * as cardHelp from '$lib/help/panel-cards';
	// Lista de paquetes a la venta (W20). Ninguno viene preseleccionado: cada uno es un enlace a su paso de confirmación.
	// Los créditos son la cifra principal; el precio con IVA, la bonificación y el precio por crédito la acompañan. Se destaca
	// solo el paquete de mayor bonificación (sin ella, ninguno). Debajo, las ventajas comunes a todos, una sola vez.
	import { resolve } from '$app/paths';
	import * as m from '$lib/paraglide/messages.js';
	import Button from '$lib/components/ui/Button.svelte';
	import Icon from '$lib/components/ui/Icon.svelte';
	import PackCard from '$lib/components/ui/PackCard.svelte';
	import type { IconName } from '$lib/components/ui/icons';
	import { creditsPluralCount } from '$lib/format/credits';
	import { FULL_INVOICE } from '$lib/shared/full-invoice';
	import {
		bestPackId,
		formatApprox,
		formatCredits,
		formatEuros,
		formatCreditsPerEuro,
		perEuroMicro,
		type ApproxAmount
	} from './format';

	interface Pack {
		readonly id: string;
		readonly name: string;
		readonly nameLang?: string | undefined;
		readonly priceCents: number;
		readonly bonusPct: number;
		readonly creditsMicro: number;
		readonly approx?: ApproxAmount | null;
	}

	let { packs, formatTag }: { packs: readonly Pack[]; formatTag: string } = $props();
	const best = $derived(bestPackId(packs));

	const perks: readonly { icon: IconName; text: string }[] = [
		{ icon: 'layers', text: m.payments_perk_apps() },
		{ icon: 'check', text: m.payments_perk_vat() },
		{
			icon: 'receipt',
			text: FULL_INVOICE.offered ? m.payments_perk_invoice() : m.payments_perk_invoice_simplified()
		},
		{ icon: 'history', text: m.payments_perk_history() }
	];
</script>

<p class="lead">{m.payments_lead()}</p>

<ul class="pack-list">
	{#each packs as pack (pack.id)}
		<li>
			<PackCard
				level={2}
				help={cardHelp.packCardHelp()}
				helpId="paquete-{pack.id}"
				name={pack.name}
				nameLang={pack.nameLang}
				ribbon={pack.id === best ? m.payments_pack_best() : ''}
				bonus={pack.bonusPct > 0
					? m.payments_pack_bonus_pill({ percent: String(pack.bonusPct) })
					: ''}
				credits={formatCredits(pack.creditsMicro, formatTag)}
				unit={m.payments_pack_unit()}
				price={formatEuros(pack.priceCents, formatTag)}
				approx={pack.approx ? formatApprox(pack.approx, formatTag) : ''}
				vat={m.payments_pack_price_vat()}
				rate={m.payments_pack_rate({
					count: creditsPluralCount(perEuroMicro(pack.priceCents, pack.creditsMicro)),
					credits: formatCreditsPerEuro(pack.priceCents, pack.creditsMicro, formatTag)
				})}
			>
				<Button
					variant={pack.id === best ? 'primary' : 'secondary'}
					href="{resolve('/panel/comprar')}?paquete={pack.id}"
					block
				>
					{m.payments_pack_buy({ price: formatEuros(pack.priceCents, formatTag) })}
				</Button>
			</PackCard>
		</li>
	{/each}
</ul>

<section class="perks" aria-labelledby="perks-titulo">
	<h2 id="perks-titulo">{m.payments_perks_label()}</h2>
	<ul>
		{#each perks as perk (perk.text)}
			<li><Icon name={perk.icon} size={20} />{perk.text}</li>
		{/each}
	</ul>
</section>

<style>
	.lead {
		margin: 0 0 var(--space-10);
		max-width: 36rem;
		font-size: var(--font-size-lg);
		color: var(--color-text-secondary);
	}

	.pack-list {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 15rem), 1fr));
		gap: var(--space-6) var(--space-5);
		align-items: stretch;
		margin: 0;
		padding: var(--space-4) 0 0;
		list-style: none;
	}

	.pack-list > li {
		display: grid;
	}

	.perks {
		margin-top: var(--space-12);
		padding: var(--space-6);
		border: 1px solid var(--border-subtle);
		border-radius: var(--radius-xl);
	}

	.perks h2 {
		margin: 0 0 var(--space-4);
		font-size: var(--font-size-sm);
	}

	.perks ul {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 13rem), 1fr));
		gap: var(--space-3) var(--space-6);
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.perks li {
		display: flex;
		align-items: flex-start;
		gap: var(--space-2);
		font-size: var(--font-size-sm);
		color: var(--color-text-primary);
	}

	.perks li :global(svg) {
		flex: none;
		color: var(--color-accent);
	}
</style>
