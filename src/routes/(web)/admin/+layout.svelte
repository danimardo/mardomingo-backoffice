<script lang="ts">
	// Layout de administración (T300; 16.5; RD-FR-15): aviso del freno global, alertas activas y la navegación, que según
	// `ADMIN_NAV_STYLE` es la barra lateral agrupada o las pestañas de `PanelNav`.
	import Banner from '$lib/components/ui/Banner.svelte';
	import AdminSidebar from '$lib/components/layout/AdminSidebar.svelte';
	import PanelNav from '$lib/components/layout/PanelNav.svelte';
	import UnsavedChangesGuard from '$lib/components/ui/UnsavedChangesGuard.svelte';
	import * as m from '$lib/paraglide/messages.js';
	import type { Snippet } from 'svelte';
	import { ADMIN_NAV_STYLE, adminNavGroups } from './admin-nav';
	import type { LayoutData } from './$types';

	let { data, children }: { data: LayoutData; children: Snippet } = $props();
</script>

<UnsavedChangesGuard />

<div class="shell" class:with-sidebar={data.isAdmin && ADMIN_NAV_STYLE === 'sidebar'}>
	{#if data.isAdmin}
		{#if ADMIN_NAV_STYLE === 'sidebar'}
			<AdminSidebar groups={adminNavGroups(data.links)} label={m.admin_nav_label()} />
		{:else}
			<PanelNav links={data.links} label={m.admin_nav_label()} />
		{/if}
	{/if}

	<div class="content">
		{#if data.isAdmin}
			{#if data.brakeActive}
				<Banner level="critical">{m.admin_layout_brake_active()}</Banner>
			{/if}
			{#if data.alertsActiveCount > 0}
				<p>
					<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- el enlace llega ya resuelto desde el layout del servidor -->
					<a href={data.alertsHref}>{m.admin_layout_alerts({ count: data.alertsActiveCount })}</a>
				</p>
			{/if}
		{/if}

		{@render children()}
	</div>
</div>

<style>
	.shell {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--space-5);
		align-items: start;
	}

	.content {
		min-width: 0;
	}

	/* Separación entre tarjetas, avisos y formularios de una pantalla de administración. */
	.content > :global(*) + :global(*) {
		margin-block-start: var(--space-5);
	}

	@media (min-width: 56.0625rem) {
		.with-sidebar {
			grid-template-columns: 14.5rem minmax(0, 1fr);
		}
	}
</style>
