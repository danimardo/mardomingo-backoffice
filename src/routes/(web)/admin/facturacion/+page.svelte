<script lang="ts">
	import * as reportHelp from '$lib/help/admin-reports';
	// W50 · `/admin/facturacion`: informe contable del periodo con filtro GET y descargas (T316; BE-FR-76). Sin JavaScript funciona igual.
	import { resolve } from '$app/paths';
	import Button from '$lib/components/ui/Button.svelte';
	import TextField from '$lib/components/ui/TextField.svelte';
	import PageHeader from '$lib/components/layout/PageHeader.svelte';
	import FilterBar from '$lib/components/ui/FilterBar.svelte';
	import EmptyState from '$lib/components/ui/EmptyState.svelte';
	import Card from '$lib/components/ui/Card.svelte';
	import * as m from '$lib/paraglide/messages.js';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
	const query = $derived(
		`desde=${encodeURIComponent(data.desde)}&hasta=${encodeURIComponent(data.hasta)}`
	);
</script>

<svelte:head>
	<title>{m.admin_billing_title()}</title>
</svelte:head>

<PageHeader title={m.admin_billing_title()} description={m.admin_billing_intro()} />

<FilterBar
	label={m.admin_billing_title()}
	applyLabel={m.admin_billing_filter()}
	variant="primary"
	action={resolve('/admin/facturacion')}
>
	<TextField
		id="desde"
		help={reportHelp.fromHelp()}
		name="desde"
		label={m.admin_billing_from()}
		value={data.desde}
		hint="AAAA-MM-DD"
		width="short"
	/>
	<TextField
		id="hasta"
		help={reportHelp.toHelp()}
		name="hasta"
		label={m.admin_billing_to()}
		value={data.hasta}
		hint="AAAA-MM-DD"
		width="short"
	/>
</FilterBar>

{#if !data.period}
	<EmptyState variant="empty" title={m.admin_billing_no_period()} />
{:else}
	<Card>
		<p>{m.admin_billing_sales({ count: String(data.sales) })}</p>
		{#if data.unconverted > 0}
			<p>{m.admin_billing_unconverted({ count: String(data.unconverted) })}</p>
		{/if}
		<div class="downloads">
			<Button href={resolve(`/admin/facturacion/exportar?archivo=ventas&${query}`)} download
				>{m.admin_billing_download_sales()}</Button
			>
			<Button href={resolve(`/admin/facturacion/exportar?archivo=mensual&${query}`)} download
				>{m.admin_billing_download_monthly()}</Button
			>
			<Button href={resolve(`/admin/facturacion/exportar?archivo=ia&${query}`)} download
				>{m.admin_billing_download_ai()}</Button
			>
		</div>
	</Card>
{/if}

<style>
	.downloads {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-3);
	}
</style>
