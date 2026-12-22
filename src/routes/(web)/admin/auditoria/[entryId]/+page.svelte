<script lang="ts">
	// W47 · `/admin/auditoria/[entryId]`: una entrada con su motivo y sus instantáneas (T303; BE-FR-55). Solo lectura.
	import { resolve } from '$app/paths';
	import PageHeader from '$lib/components/layout/PageHeader.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import Card from '$lib/components/ui/Card.svelte';
	import DetailList from '$lib/components/ui/DetailList.svelte';
	import * as m from '$lib/paraglide/messages.js';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	function show(value: unknown): string {
		return value === null || value === undefined
			? m.admin_audit_none()
			: JSON.stringify(value, null, 2);
	}
</script>

<svelte:head>
	<title>{m.admin_audit_entry_title()}</title>
</svelte:head>

<PageHeader title={m.admin_audit_entry_title()}>
	{#snippet actions()}
		<Button href={resolve('/admin/auditoria')} variant="ghost">{m.admin_audit_back()}</Button>
	{/snippet}
</PageHeader>

<div class="stack">
	<Card>
		<DetailList
			items={[
				{
					label: m.admin_audit_col_date(),
					value: new Date(data.entry.createdAt).toLocaleString('es-ES')
				},
				{ label: m.admin_audit_col_action(), value: data.entry.action, mono: true },
				{
					label: m.admin_audit_col_entity(),
					value: `${data.entry.entity}${data.entry.entityId ? ` · ${data.entry.entityId}` : ''}`,
					mono: true
				},
				{ label: m.admin_audit_col_reason(), value: data.entry.reason ?? m.admin_audit_none() }
			]}
		/>
	</Card>

	<!-- La carga útil se desplaza en horizontal, sin partirse; por eso el bloque es enfocable (WCAG 2.1.1). -->
	<Card id="antes" title={m.admin_audit_before()}>
		<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
		<pre tabindex="0" aria-labelledby="antes" role="region">{show(data.entry.before)}</pre>
	</Card>
	<Card id="despues" title={m.admin_audit_after()}>
		<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
		<pre tabindex="0" aria-labelledby="despues" role="region">{show(data.entry.after)}</pre>
	</Card>
</div>

<style>
	.stack {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--space-5);
	}

	pre {
		margin: 0;
		overflow-x: auto;
		font-family: var(--font-mono);
		font-size: var(--font-size-sm);
	}

	pre:focus-visible {
		outline: 2px solid var(--color-focus-ring);
		outline-offset: 2px;
	}
</style>
