<script lang="ts">
	// W03 · Precios (BE-FR-73, BE-FR-113). Primero los paquetes, con un destacado y ejemplos calculados con los datos
	// configurados; debajo, el coste típico por operación y las preguntas frecuentes. Sin paquetes o sin costes la página lo
	// dice y sigue siendo útil. No muestra modelos ni márgenes. Sin JavaScript funciona igual.
	import { resolve } from '$app/paths';
	import CurrencyForm from '$lib/components/layout/CurrencyForm.svelte';
	import PageHeader from '$lib/components/layout/PageHeader.svelte';
	import {
		bestPackId,
		formatApprox,
		formatCreditsPerEuro,
		formatEuros,
		perEuroMicro
	} from '$lib/components/payments/format';
	import Button from '$lib/components/ui/Button.svelte';
	import Card from '$lib/components/ui/Card.svelte';
	import DataTable from '$lib/components/ui/DataTable.svelte';
	import EmptyState from '$lib/components/ui/EmptyState.svelte';
	import Faq from '$lib/components/ui/Faq.svelte';
	import Notice from '$lib/components/ui/Notice.svelte';
	import PackCard from '$lib/components/ui/PackCard.svelte';
	import { creditsPluralCount, formatCredits } from '$lib/format/credits';
	import * as m from '$lib/paraglide/messages.js';
	import { getLocale } from '$lib/paraglide/runtime.js';
	import { publicLangOf } from '$lib/shared/locale';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
	const lang = publicLangOf(getLocale());

	type Example = PageData['packs'][number]['examples'][number];

	// El destacado es el de mayor bonificación; sin bonificaciones, el central, con una cinta que no promete ventaja.
	const bonusBest = $derived(bestPackId(data.packs));
	const featured = $derived(
		bonusBest ?? (data.packs.length > 1 ? data.packs[Math.floor(data.packs.length / 2)]?.id : null)
	);
	const ribbon = $derived(
		bonusBest === null ? m.prices_pack_recommended() : m.payments_pack_best()
	);

	const whole = $derived(new Intl.NumberFormat(data.formatTag, { useGrouping: 'always' }));
	const hours = $derived(new Intl.NumberFormat(data.formatTag, { maximumFractionDigits: 1 }));

	function exampleText(example: Example): string {
		if (example.kind === 'operation') {
			const name =
				data.groups.length > 1
					? m.prices_operation_of_app({ name: example.name, app: example.appName })
					: example.name;
			return m.prices_pack_uses({ count: example.uses, uses: whole.format(example.uses), name });
		}
		if (example.minutes < 60) {
			const count = example.minutes;
			return m.prices_pack_minutes({ count, minutes: whole.format(count) });
		}
		// Horas con un decimal, hacia abajo.
		const count = Math.floor(example.minutes / 6) / 10;
		return m.prices_pack_hours({ count, hours: hours.format(count) });
	}

	const buyHref = (packId: string): string =>
		data.signedIn && data.canPurchase
			? `${resolve('/panel/comprar')}?paquete=${encodeURIComponent(packId)}`
			: resolve('/registro');

	const columns = [
		{ key: 'operation', label: m.prices_col_operation(), align: 'start' as const },
		{ key: 'typical', label: m.prices_col_typical(), align: 'end' as const },
		{ key: 'source', label: m.prices_col_source(), align: 'start' as const }
	];

	function rowsOf(operations: PageData['groups'][number]['operations']): string[][] {
		return operations.map((operation) => [
			operation.name,
			operation.typicalMicro === null
				? m.prices_no_data()
				: formatCredits(operation.typicalMicro, data.formatTag),
			operation.source === 'manual'
				? m.prices_source_manual()
				: operation.source === 'auto'
					? m.prices_source_auto()
					: '—'
		]);
	}

	const faq = [
		{ question: m.prices_faq_credit_q(), answer: m.prices_faq_credit_a() },
		{ question: m.prices_faq_subscription_q(), answer: m.prices_faq_subscription_a() },
		{ question: m.prices_faq_expiry_q(), answer: m.prices_faq_expiry_a() },
		{ question: m.prices_faq_apps_q(), answer: m.prices_faq_apps_a() },
		{ question: m.prices_faq_vat_q(), answer: m.prices_faq_vat_a() },
		{ question: m.prices_faq_balance_q(), answer: m.prices_faq_balance_a() },
		{ question: m.prices_faq_withdrawal_q(), answer: m.prices_faq_withdrawal_a() }
	];
</script>

<svelte:head>
	<title>{m.prices_title()}</title>
</svelte:head>

<div class="prices">
	<div class="hero">
		<PageHeader title={m.prices_title()} description={m.prices_intro()} />
	</div>

	<section class="packs" aria-labelledby="paquetes-titulo">
		<h2 id="paquetes-titulo">{m.prices_packs_title()}</h2>
		{#if !data.canPurchase}
			<Notice tone="info"><p>{m.prices_coming_soon()}</p></Notice>
		{/if}
		{#if data.packs.length === 0}
			<Card>
				<EmptyState variant="empty" title={m.prices_packs_empty()}>
					{#snippet actions()}
						<Button href={resolve('/registro')} variant="primary">{m.layout_nav_register()}</Button>
					{/snippet}
				</EmptyState>
			</Card>
		{:else}
			<ul class="pack-list">
				{#each data.packs as pack (pack.id)}
					<li>
						<PackCard
							name={pack.name}
							nameLang={pack.nameLang}
							ribbon={pack.id === featured ? ribbon : ''}
							bonus={pack.bonusPct > 0
								? m.payments_pack_bonus_pill({ percent: String(pack.bonusPct) })
								: ''}
							credits={formatCredits(pack.creditsMicro, data.formatTag)}
							unit={m.payments_pack_unit()}
							price={formatEuros(pack.priceCents, data.formatTag)}
							approx={pack.approx ? formatApprox(pack.approx, data.formatTag) : ''}
							vat={m.payments_pack_price_vat()}
							rate={m.payments_pack_rate({
								count: creditsPluralCount(perEuroMicro(pack.priceCents, pack.creditsMicro)),
								credits: formatCreditsPerEuro(pack.priceCents, pack.creditsMicro, data.formatTag)
							})}
							examples={pack.examples.map(exampleText)}
							examplesLabel={m.prices_pack_examples()}
						>
							<Button
								variant={pack.id === featured ? 'primary' : 'secondary'}
								href={buyHref(pack.id)}
								block
							>
								{data.signedIn && data.canPurchase
									? m.payments_pack_buy({ price: formatEuros(pack.priceCents, data.formatTag) })
									: m.prices_pack_register({ name: pack.name })}
							</Button>
						</PackCard>
					</li>
				{/each}
			</ul>
			{#if data.packs.some((pack) => pack.examples.length > 0)}
				<p class="muted">{m.prices_examples_note()}</p>
			{/if}
			{#if data.currencyForm !== null}
				<CurrencyForm {...data.currencyForm} formatTag={data.formatTag} align="center" />
			{/if}
		{/if}
	</section>

	<section class="operations" aria-labelledby="operaciones-titulo">
		<h2 id="operaciones-titulo">{m.prices_operations_title()}</h2>
		<Notice tone="info"><p>{m.prices_warning()}</p></Notice>
		{#if data.dictationMinuteMicro !== null}
			<p>
				{m.prices_example_minute({
					count: creditsPluralCount(data.dictationMinuteMicro),
					credits: formatCredits(data.dictationMinuteMicro, data.formatTag)
				})}
			</p>
		{/if}
		{#if data.groups.length === 0}
			<Card><EmptyState variant="empty" title={m.prices_empty()} /></Card>
		{:else}
			{#each data.groups as group, index (group.appName)}
				<Card title={group.appName} titleLang={group.appNameLang} id={`app-${String(index)}`}>
					{#if group.operations.every((operation) => operation.typicalMicro === null)}
						<p>{m.prices_app_empty({ name: group.appName })}</p>
					{:else}
						<DataTable
							caption={m.prices_caption({ name: group.appName })}
							{columns}
							rows={rowsOf(group.operations)}
						/>
					{/if}
				</Card>
			{/each}
		{/if}
		{#if data.computedOn !== null}
			<p class="muted">{m.prices_computed({ date: data.computedOn })}</p>
		{/if}
	</section>

	<Faq title={m.prices_faq_title()} items={faq} compact />

	<p class="closing">
		<Button href={resolve('/registro')} variant="primary">{m.layout_nav_register()}</Button>
		<a href={resolve('/(web)/(public)/[[lang=publicLocale]]/terminos', { lang })}
			>{m.prices_terms_link()}</a
		>
	</p>
</div>

<style>
	.prices {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--space-12);
	}

	/* El hueco lo pone la rejilla. */
	.prices :global(.page-header) {
		margin: 0;
	}

	.hero {
		text-align: center;
	}

	.hero :global(.page-header) {
		justify-content: center;
	}

	.packs,
	.operations {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--space-5);
	}

	h2 {
		margin: 0;
		font-size: var(--font-size-xl);
		font-weight: var(--font-weight-title);
		line-height: 1.25;
		text-align: center;
	}

	.pack-list {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 15rem), 1fr));
		gap: var(--space-5);
		align-items: stretch;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.pack-list > li {
		display: grid;
		min-width: 0;
	}

	p {
		margin: 0;
	}

	.muted {
		font-size: var(--font-size-sm);
		color: var(--color-text-muted);
		text-align: center;
	}

	.closing {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: var(--space-3);
	}
</style>
