<script lang="ts">
	import Button from '$lib/components/ui/Button.svelte';
	// W33 · `/admin`: resumen del administrador (T304; BE-FR-46). Alertas activas con su fecha y el estado del freno. Sin JavaScript funciona igual.
	import { resolve } from '$app/paths';
	import Banner from '$lib/components/ui/Banner.svelte';
	import PageHeader from '$lib/components/layout/PageHeader.svelte';
	import Card from '$lib/components/ui/Card.svelte';
	import StatCard from '$lib/components/ui/StatCard.svelte';
	import * as m from '$lib/paraglide/messages.js';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
</script>

<svelte:head>
	<title>{m.admin_home_title()}</title>
</svelte:head>

<PageHeader title={m.admin_home_title()} />

<div class="tiles">
	<Card>
		<StatCard
			headingId="alertas"
			label={m.admin_home_alerts()}
			value={String(data.alerts.length)}
			hint={data.alerts.length === 0 ? m.admin_home_no_alerts() : ''}
		/>
		{#if data.alerts.length > 0}
			<ul>
				{#each data.alerts as alert (alert.key)}
					<li>
						<Banner level="warning"
							>{alert.key} · {new Date(alert.activatedAt).toLocaleString('es-ES')}</Banner
						>
					</li>
				{/each}
			</ul>
		{/if}
	</Card>

	<Card id="freno-resumen" title={m.admin_home_brake()}>
		<p>
			{data.brake.active
				? m.admin_protections_brake_active()
				: m.admin_protections_brake_inactive()}
		</p>
		<p>
			<Button href={resolve('/admin/protecciones')} variant="secondary"
				>{m.admin_protections_title()}</Button
			>
		</p>
	</Card>

	<Card id="cuentas-resumen" title={m.admin_home_accounts({ count: String(data.accounts) })}>
		<p>
			<a href={resolve('/admin/usuarios')}>{m.admin_users_title()}</a> ·
			<a href={resolve('/admin/auditoria')}>{m.admin_audit_title()}</a>
		</p>
	</Card>
</div>

<style>
	.tiles {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 16rem), 1fr));
		gap: var(--space-5);
		align-items: start;
	}

	ul {
		display: grid;
		gap: var(--space-2);
		margin: 0;
		padding: 0;
		list-style: none;
	}
</style>
