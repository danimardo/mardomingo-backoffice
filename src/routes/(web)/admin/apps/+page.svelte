<script lang="ts">
	import { confirmHelp } from '$lib/help/admin-common';
	import * as help from '$lib/help/admin-apps';
	// W39 · `/admin/apps`: apps de la plataforma y alta de una nueva (T310; BE-FR-61, BE-FR-62). Los campos complejos van como JSON validado
	// por el servicio. Sin JavaScript funciona igual.
	import { resolve } from '$app/paths';
	import Banner from '$lib/components/ui/Banner.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import Checkbox from '$lib/components/ui/Checkbox.svelte';
	import TextField from '$lib/components/ui/TextField.svelte';
	import PageHeader from '$lib/components/layout/PageHeader.svelte';
	import Card from '$lib/components/ui/Card.svelte';
	import Chip from '$lib/components/ui/Chip.svelte';
	import EmptyState from '$lib/components/ui/EmptyState.svelte';
	import FormGrid from '$lib/components/ui/FormGrid.svelte';
	import Textarea from '$lib/components/ui/Textarea.svelte';
	import * as m from '$lib/paraglide/messages.js';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();
	const errors = $derived<Readonly<Record<string, string>>>(form?.errors ?? {});
	const slugError = $derived(
		errors.slug === 'slug_format'
			? m.admin_apps_slug_invalid()
			: errors.slug === 'validation_required'
				? m.validation_required()
				: ''
	);
</script>

<svelte:head>
	<title>{m.admin_apps_title()}</title>
</svelte:head>

<PageHeader title={m.admin_apps_title()} description={m.admin_apps_intro()}>
	{#snippet actions()}
		<Button href={resolve('/admin/apps/importar')} variant="primary"
			>{m.admin_apps_import_link()}</Button
		>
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

{#if form?.formError}
	<Banner level="critical">{m.admin_apps_error()}</Banner>
{/if}

<section aria-labelledby="lista-apps">
	<h2 id="lista-apps">{m.admin_apps_list_heading()}</h2>
	{#if data.apps.length === 0}
		<EmptyState variant="empty" title={m.admin_apps_empty()} />
	{:else}
		<ul class="apps">
			{#each data.apps as app (app.id)}
				<li>
					<Card>
						<div class="app-head">
							<h3>{app.name}</h3>
							<Chip tone={app.status === 'active' ? 'ok' : 'muted'}
								>{app.status === 'active'
									? m.admin_app_status_active()
									: m.admin_app_status_disabled()}</Chip
							>
						</div>
						<code>{app.slug}</code>
						<p>{m.admin_apps_operations_count({ count: String(app.operations) })}</p>
						<div class="app-actions">
							<Button href={resolve(`/admin/apps/${app.slug}`)} variant="secondary"
								>{m.admin_apps_open()}<span class="hidden"> {app.name}</span></Button
							>
							<Button href={resolve(`/admin/apps/${app.slug}/exportar`)} download variant="ghost"
								>{m.admin_apps_export()}<span class="hidden"> {app.name}</span></Button
							>
						</div>
					</Card>
				</li>
			{/each}
		</ul>
	{/if}
</section>

<Card id="nueva-app" title={m.admin_apps_new_heading()}>
	<form method="POST" action="?/crearApp">
		<FormGrid>
			<div data-span="4">
				<TextField
					id="slug"
					help={help.slugHelp()}
					name="slug"
					label={m.admin_apps_slug()}
					hint={m.admin_apps_slug_format()}
					error={slugError}
					required
				/>
			</div>
			<div data-span="4">
				<TextField
					id="nombre"
					help={help.appNameHelp()}
					name="nombre"
					label={m.admin_apps_name()}
					required
				/>
			</div>
			<div data-span="4">
				<TextField
					id="soporte"
					help={help.appSupportHelp()}
					name="soporte"
					label={m.admin_apps_support()}
				/>
			</div>
			<div data-span="12">
				<TextField
					id="descripcion"
					help={help.appDescriptionHelp()}
					name="descripcion"
					label={m.admin_apps_description()}
				/>
			</div>
			<div data-span="6">
				<Textarea
					mono
					rows={4}
					id="tiposCliente"
					help={help.clientTypesHelp()}
					name="tiposCliente"
					label={m.admin_apps_client_types()}
					hint={m.admin_apps_hint_client_types()}
				/>
			</div>
			<div data-span="6">
				<Textarea
					mono
					rows={4}
					id="enlaces"
					help={help.linksHelp()}
					name="enlaces"
					label={m.admin_apps_links()}
					hint={m.admin_apps_hint_links()}
				/>
			</div>
			<div data-span="6">
				<Textarea
					mono
					rows={6}
					id="esquemaSincronizacion"
					help={help.syncSchemaHelp()}
					name="esquemaSincronizacion"
					label={m.admin_apps_sync_schema()}
					hint={m.admin_apps_hint_sync()}
				/>
			</div>
			<div data-span="6">
				<Textarea
					mono
					rows={6}
					id="origenes"
					help={help.originsHelp()}
					name="origenes"
					label={m.admin_apps_origins()}
					hint={m.admin_apps_hint_origins()}
				/>
			</div>
			<div data-span="12">
				<Checkbox
					id="confirmado"
					helpSubject={m.admin_apps_confirm()}
					help={confirmHelp()}
					name="confirmado"
					value="true">{m.admin_apps_confirm()}</Checkbox
				>
			</div>
			<div data-actions>
				<Button type="submit" variant="secondary">{m.admin_apps_create()}</Button>
			</div>
		</FormGrid>
	</form>
</Card>

<style>
	h2 {
		margin: 0 0 var(--space-3);
		font-size: var(--font-size-lg);
	}

	.apps {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 18rem), 1fr));
		gap: var(--space-4);
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.app-head {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-2);
	}

	h3 {
		margin: 0;
		font-size: var(--font-size-md);
		overflow-wrap: anywhere;
	}

	code {
		font-family: var(--font-mono);
		font-size: var(--font-size-sm);
		overflow-wrap: anywhere;
	}

	.app-actions {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-2);
	}

	.hidden {
		position: absolute;
		inline-size: 1px;
		block-size: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}
</style>
