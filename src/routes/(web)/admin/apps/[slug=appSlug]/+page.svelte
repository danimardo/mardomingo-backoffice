<script lang="ts">
	import { confirmHelp, reasonHelp } from '$lib/help/admin-common';
	import * as help from '$lib/help/admin-apps';
	import * as opHelp from '$lib/help/admin-operations';
	import { translationHelp } from '$lib/help/admin-translations';
	// W40 · `/admin/apps/[slug]`: ficha de la app con sus sobrescrituras de límites (T310; BE-FR-61 CA3). Avisa de los predeterminados
	// que el esquema vigente ya no admite (C-45). Sin JavaScript funciona igual.
	import { resolve } from '$app/paths';
	import Banner from '$lib/components/ui/Banner.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import Checkbox from '$lib/components/ui/Checkbox.svelte';
	import Select from '$lib/components/ui/Select.svelte';
	import TextField from '$lib/components/ui/TextField.svelte';
	import { REASON_MAX_LENGTH, reasonFieldOf } from '$lib/schemas/common/reason';
	import PageHeader from '$lib/components/layout/PageHeader.svelte';
	import Card from '$lib/components/ui/Card.svelte';
	import Chip from '$lib/components/ui/Chip.svelte';
	import DataTable from '$lib/components/ui/DataTable.svelte';
	import FormGrid from '$lib/components/ui/FormGrid.svelte';
	import Textarea from '$lib/components/ui/Textarea.svelte';
	import TranslationsForm from '$lib/components/admin/TranslationsForm.svelte';
	import * as m from '$lib/paraglide/messages.js';
	import { APP_TRANSLATION_LIMITS } from '$lib/schemas/common/translations';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();
	const errors = $derived<Readonly<Record<string, string>>>(form?.errors ?? {});
	const kindLabels = {
		chat: m.admin_apps_operation_kind_chat(),
		transcription: m.admin_apps_operation_kind_transcription(),
		image: m.admin_apps_operation_kind_image(),
		speech: m.admin_apps_operation_kind_speech()
	};
	const operationColumns = [
		{ key: 'key', label: m.admin_apps_operations_column_key() },
		{ key: 'name', label: m.admin_apps_operations_column_name() },
		{ key: 'kind', label: m.admin_apps_operation_kind() },
		{ key: 'state', label: m.admin_operation_status() },
		{ key: 'maxCost', label: m.admin_apps_operations_column_max_cost(), align: 'end' as const }
	];
	const operationRows = $derived(
		data.operations.map((operation) => [
			operation.key,
			operation.name,
			kindLabels[operation.kind],
			operation.active ? m.admin_operation_active() : m.admin_operation_inactive(),
			String(operation.maxCostMicro)
		])
	);
	const translationFields = [
		{
			key: 'name',
			label: m.admin_translations_field_name(),
			help: translationHelp(),
			maxlength: APP_TRANSLATION_LIMITS.name
		},
		{
			key: 'description',
			label: m.admin_translations_field_description(),
			help: translationHelp(),
			maxlength: APP_TRANSLATION_LIMITS.description
		},
		{
			key: 'postVerifyText',
			label: m.admin_translations_field_post_verify(),
			help: translationHelp(),
			maxlength: APP_TRANSLATION_LIMITS.postVerifyText
		},
		{
			key: 'maintenanceMessage',
			label: m.admin_translations_field_maintenance(),
			help: translationHelp(),
			maxlength: APP_TRANSLATION_LIMITS.maintenanceMessage
		}
	];
</script>

<svelte:head>
	<title>{data.app.name}</title>
</svelte:head>

<PageHeader title={data.app.name} description={data.app.description ?? ''}>
	{#snippet actions()}
		<Button href={resolve(`/admin/apps/${data.app.slug}/predeterminados`)} variant="secondary"
			>{m.admin_apps_defaults_link()}</Button
		>
		<Button href={resolve(`/admin/apps/${data.app.slug}/exportar`)} download variant="secondary"
			>{m.admin_app_export()}</Button
		>
		<Button href={resolve('/admin/apps')} variant="ghost">{m.admin_apps_title()}</Button>
	{/snippet}
</PageHeader>

<p class="meta">
	<code>{data.app.slug}</code>
	<Chip tone={data.app.status === 'active' ? 'ok' : 'muted'}
		>{data.app.status === 'active'
			? m.admin_app_status_active()
			: m.admin_app_status_disabled()}</Chip
	>
	<span>{m.admin_app_export_hint()}</span>
</p>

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

{#if data.staleDefaults.length > 0}
	<Banner level="warning">
		{m.admin_apps_stale_defaults({ categories: data.staleDefaults.join(', ') })}
		<a href={resolve(`/admin/apps/${data.app.slug}/predeterminados`)}
			>{m.admin_apps_stale_defaults_link()}</a
		>
	</Banner>
{/if}

<Card id="datos-app" title={m.admin_apps_details_heading()}>
	<form method="POST" action="?/guardarApp">
		<FormGrid>
			<div data-span="6">
				<TextField
					id="nombre"
					help={help.appNameHelp()}
					name="nombre"
					label={m.admin_apps_details_name()}
					value={data.details.name}
					required
				/>
			</div>
			<div data-span="6">
				<TextField
					id="soporte"
					help={help.appSupportHelp()}
					name="soporte"
					label={m.admin_apps_details_support()}
					value={data.details.supportEmail}
				/>
			</div>
			<div data-span="12">
				<TextField
					id="descripcion"
					help={help.appDescriptionHelp()}
					name="descripcion"
					label={m.admin_apps_details_description()}
					value={data.details.description}
				/>
			</div>
			<div data-span="12">
				<TextField
					id="texto-post-verificacion"
					help={help.postVerifyHelp()}
					name="textoPostVerificacion"
					label={m.admin_apps_details_post_verify()}
					value={data.details.postVerifyText}
				/>
			</div>
			<div data-span="6">
				<Textarea
					mono
					rows={8}
					id="enlaces"
					help={help.linksHelp()}
					name="enlaces"
					label={m.admin_apps_details_links()}
					value={data.details.links}
					hint={m.admin_apps_hint_json()}
					required
				/>
			</div>
			<div data-span="6">
				<Textarea
					mono
					rows={8}
					id="origenes"
					help={help.originsHelp()}
					name="origenes"
					label={m.admin_apps_details_origins()}
					value={data.details.allowedOrigins}
					hint={m.admin_apps_hint_json()}
					required
				/>
			</div>
			<div data-span="12">
				<Textarea
					mono
					rows={10}
					id="esquema-sincronizacion"
					help={help.syncSchemaHelp()}
					name="esquemaSincronizacion"
					label={m.admin_apps_details_sync()}
					value={data.details.syncSchema}
					hint={m.admin_apps_hint_json()}
					required
				/>
			</div>
			<div data-span="8">
				<TextField
					id="motivo-datos"
					help={reasonHelp()}
					name="motivo"
					label={m.admin_apps_reason()}
					required
					maxlength={REASON_MAX_LENGTH}
					{...reasonFieldOf(form, 'guardarApp')}
				/>
			</div>
			<div data-span="4" data-align="end">
				<Checkbox
					id="confirmado-datos"
					helpSubject={m.admin_apps_confirm_change()}
					help={confirmHelp()}
					name="confirmado"
					value="true">{m.admin_apps_confirm_change()}</Checkbox
				>
			</div>
			<div data-actions>
				<Button type="submit" variant="primary">{m.admin_apps_details_save()}</Button>
			</div>
		</FormGrid>
	</form>
</Card>

<Card id="traducciones" title={m.admin_translations_title()}>
	<TranslationsForm
		action="?/guardarTraducciones"
		scope="traducciones"
		fields={translationFields}
		values={data.translations}
		{form}
	/>
</Card>

<Card id="versiones" title={m.admin_apps_versions_heading()}>
	<form method="POST" action="?/guardarVersiones">
		<FormGrid>
			<div data-span="3">
				<TextField
					id="version-minima"
					help={help.versionMinHelp()}
					name="versionMinima"
					label={m.admin_apps_versions_min()}
					value={data.versions.minAppVersion}
					hint="x.y.z"
				/>
			</div>
			<div data-span="3">
				<TextField
					id="version-recomendada"
					help={help.versionRecommendedHelp()}
					name="versionRecomendada"
					label={m.admin_apps_versions_recommended()}
					value={data.versions.recommendedAppVersion}
					hint="x.y.z"
				/>
			</div>
			<div data-span="6" data-align="end">
				<Checkbox
					id="exigir-version"
					helpSubject={m.admin_apps_versions_enforce()}
					help={help.versionEnforceHelp()}
					name="exigirVersion"
					value="true"
					checked={data.versions.enforceVersion}>{m.admin_apps_versions_enforce()}</Checkbox
				>
			</div>
			<div data-span="8">
				<TextField
					id="motivo-versiones"
					help={reasonHelp()}
					name="motivo"
					label={m.admin_apps_reason()}
					required
					maxlength={REASON_MAX_LENGTH}
					{...reasonFieldOf(form, 'guardarVersiones')}
				/>
			</div>
			<div data-span="4" data-align="end">
				<Checkbox
					id="confirmado-versiones"
					helpSubject={m.admin_apps_confirm_change()}
					help={confirmHelp()}
					name="confirmado"
					value="true">{m.admin_apps_confirm_change()}</Checkbox
				>
			</div>
			<div data-actions>
				<Button type="submit" variant="secondary">{m.admin_apps_versions_save()}</Button>
			</div>
		</FormGrid>
	</form>
</Card>

<Card id="operaciones" title={m.admin_apps_operations_heading()}>
	{#if data.operations.length === 0}
		<p>{m.admin_apps_operations_empty()}</p>
	{:else}
		<DataTable
			caption={m.admin_apps_operations_heading()}
			hideCaption
			columns={operationColumns}
			rows={operationRows}
		>
			{#snippet cell(value: string, key: string, index: number)}
				{@const operation = data.operations[index]}
				{#if key === 'key' && operation}
					<a href={resolve(`/admin/apps/${data.app.slug}/operaciones/${operation.key}`)}>{value}</a>
				{:else if key === 'state' && operation}
					<Chip tone={operation.active ? 'ok' : 'muted'}>{value}</Chip>
				{:else}
					{value}
				{/if}
			{/snippet}
		</DataTable>
	{/if}
</Card>

<Card id="nueva-operacion" title={m.admin_apps_operation_new_heading()}>
	<p>{m.admin_apps_operation_new_intro()}</p>
	<form method="POST" action="?/crearOperacion">
		<FormGrid>
			<div data-span="4">
				<TextField
					id="op-clave"
					help={opHelp.keyHelp()}
					name="clave"
					label={m.admin_apps_operation_key()}
					required
				/>
			</div>
			<div data-span="4">
				<TextField
					id="op-nombre"
					help={opHelp.nameHelp()}
					name="nombre"
					label={m.admin_apps_operation_name()}
					required
				/>
			</div>
			<div data-span="4">
				<Select
					id="op-tipo"
					help={opHelp.kindHelp()}
					name="tipo"
					label={m.admin_apps_operation_kind()}
					value="chat"
					options={[
						{ value: 'chat', label: m.admin_apps_operation_kind_chat() },
						{ value: 'transcription', label: m.admin_apps_operation_kind_transcription() },
						{ value: 'image', label: m.admin_apps_operation_kind_image() },
						{ value: 'speech', label: m.admin_apps_operation_kind_speech() }
					]}
				/>
			</div>
			<div data-span="6">
				<TextField
					id="op-modelo"
					help={opHelp.modelHelp()}
					name="modelo"
					label={m.admin_apps_operation_model()}
				/>
			</div>
			<div data-span="6">
				<TextField
					id="op-grupo"
					help={opHelp.groupHelp()}
					name="grupo"
					label={m.admin_apps_operation_group()}
				/>
			</div>
			<div data-span="3">
				<TextField
					id="op-tiempo"
					help={opHelp.timeoutHelp()}
					name="tiempoMs"
					label={m.admin_apps_operation_timeout()}
					required
				/>
			</div>
			<div data-span="3">
				<TextField
					id="op-coste"
					help={opHelp.maxCostHelp()}
					name="costeMaximoMicro"
					label={m.admin_apps_operation_max_cost()}
					required
				/>
			</div>
			<div data-span="6">
				<Textarea
					mono
					rows={3}
					id="op-capacidades"
					help={opHelp.capabilitiesHelp()}
					name="capacidades"
					label={m.admin_apps_operation_capabilities()}
					hint={m.admin_apps_hint_json()}
					required
				/>
			</div>
			<div data-span="12">
				<Textarea
					mono
					rows={3}
					id="op-voz"
					help={opHelp.speechHelp()}
					name="configuracionVoz"
					label={m.admin_apps_operation_speech_config()}
					hint={m.admin_apps_operation_speech_config_hint()}
				/>
			</div>
			<div data-span="8">
				<TextField
					id="motivo-operacion"
					help={reasonHelp()}
					name="motivo"
					label={m.admin_apps_reason()}
					required
					maxlength={REASON_MAX_LENGTH}
					{...reasonFieldOf(form, 'crearOperacion')}
				/>
			</div>
			<div data-span="4" data-align="end">
				<Checkbox
					id="confirmado-operacion"
					helpSubject={m.admin_apps_confirm()}
					help={confirmHelp()}
					name="confirmado"
					value="true">{m.admin_apps_confirm()}</Checkbox
				>
			</div>
			<div data-actions>
				<Button type="submit" variant="secondary">{m.admin_apps_operation_create()}</Button>
			</div>
		</FormGrid>
	</form>
</Card>

<Card id="mantenimiento" title={m.admin_apps_maintenance_heading()}>
	<form method="POST" action="?/previsualizarMantenimiento">
		<FormGrid>
			<div data-span="12">
				<Checkbox
					id="activo-mantenimiento"
					helpSubject={m.admin_apps_maintenance_active()}
					help={help.maintenanceActiveHelp()}
					name="activo"
					value="true">{m.admin_apps_maintenance_active()}</Checkbox
				>
			</div>
			<div data-span="12">
				<TextField
					id="mensaje-mantenimiento"
					help={help.maintenanceMessageHelp()}
					name="mensaje"
					label={m.admin_apps_maintenance_message()}
					value={data.app.maintenanceMessage}
				/>
			</div>
			<div data-actions>
				<Button type="submit" variant="secondary">{m.admin_apps_maintenance_preview()}</Button>
			</div>
		</FormGrid>
	</form>

	{#if form?.maintenancePreview}
		<section aria-labelledby="vista-previa-mantenimiento">
			<h3 id="vista-previa-mantenimiento">{m.admin_apps_maintenance_preview_title()}</h3>
			<p>
				{form.maintenancePreview.before.active
					? m.admin_apps_maintenance_on()
					: m.admin_apps_maintenance_off()}
				→
				{form.maintenancePreview.after.active
					? m.admin_apps_maintenance_on()
					: m.admin_apps_maintenance_off()}
			</p>
			<form method="POST" action="?/guardarMantenimiento">
				<input
					type="hidden"
					name="activo"
					value={form.maintenancePreview.after.active ? 'true' : 'false'}
				/><input
					type="hidden"
					name="mensaje"
					value={form.maintenancePreview.after.message}
				/><FormGrid>
					<div data-span="8">
						<TextField
							id="motivo-mantenimiento"
							help={reasonHelp()}
							name="motivo"
							label={m.admin_apps_reason()}
							required
							maxlength={REASON_MAX_LENGTH}
							{...reasonFieldOf(form, 'guardarMantenimiento')}
						/>
					</div>
					<div data-span="4" data-align="end">
						<Checkbox
							id="confirmado-mantenimiento"
							helpSubject={m.admin_apps_confirm_change()}
							help={confirmHelp()}
							name="confirmado"
							value="true">{m.admin_apps_confirm_change()}</Checkbox
						>
					</div>
					<div data-actions>
						<Button type="submit" variant="primary">{m.admin_apps_maintenance_save()}</Button>
					</div>
				</FormGrid>
			</form>
		</section>
	{/if}
</Card>

<Card id="login-navegador" title={m.admin_apps_browser_login_heading()}>
	<p>{m.admin_apps_browser_login_intro()}</p>
	<form method="POST" action="?/guardarLoginNavegador">
		<FormGrid>
			<div data-span="12">
				<Checkbox
					id="activo-login-navegador"
					helpSubject={m.admin_apps_browser_login_enabled()}
					help={help.browserLoginHelp()}
					name="activo"
					value="true"
					checked={data.browserLogin.enabled}>{m.admin_apps_browser_login_enabled()}</Checkbox
				>
			</div>
			<div data-span="6">
				<TextField
					id="camino-login-navegador"
					help={help.browserPathHelp()}
					name="camino"
					label={m.admin_apps_browser_login_path()}
					hint={m.admin_apps_browser_login_path_hint()}
					value={data.browserLogin.redirectPath}
					error={errors.camino ?? ''}
				/>
			</div>
			<div data-span="8">
				<TextField
					id="motivo-login-navegador"
					help={reasonHelp()}
					name="motivo"
					label={m.admin_apps_reason()}
					required
					maxlength={REASON_MAX_LENGTH}
					{...reasonFieldOf(form, 'guardarLoginNavegador')}
				/>
			</div>
			<div data-span="4" data-align="end">
				<Checkbox
					id="confirmado-login-navegador"
					helpSubject={m.admin_apps_confirm_change()}
					help={confirmHelp()}
					name="confirmado"
					value="true">{m.admin_apps_confirm_change()}</Checkbox
				>
			</div>
			<div data-actions>
				<Button type="submit" variant="secondary">{m.admin_apps_browser_login_save()}</Button>
			</div>
		</FormGrid>
	</form>
</Card>

<Card id="sobrescrituras" title={m.admin_apps_overrides_heading()}>
	<p>{m.admin_apps_overrides_intro()}</p>
	<form method="POST" action="?/guardarSobrescrituras">
		<FormGrid>
			<div data-span="12">
				<Textarea
					mono
					rows={4}
					id="sobrescrituras-json"
					help={help.overridesHelp()}
					name="sobrescrituras"
					label={m.admin_apps_overrides_json()}
					error={errors.sobrescrituras ?? ''}
					hint={m.admin_apps_hint_overrides()}
					required
				/>
			</div>
			<div data-span="8">
				<TextField
					id="motivo"
					help={reasonHelp()}
					name="motivo"
					label={m.admin_apps_reason()}
					required
					maxlength={REASON_MAX_LENGTH}
					{...reasonFieldOf(form, 'guardarSobrescrituras')}
				/>
			</div>
			<div data-span="4" data-align="end">
				<Checkbox
					id="confirmado"
					helpSubject={m.admin_apps_confirm_change()}
					help={confirmHelp()}
					name="confirmado"
					value="true">{m.admin_apps_confirm_change()}</Checkbox
				>
			</div>
			<div data-actions>
				<Button type="submit" variant="secondary">{m.admin_apps_save()}</Button>
			</div>
		</FormGrid>
	</form>
</Card>

<style>
	.meta {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--space-3);
		color: var(--color-text-secondary);
	}

	code {
		font-family: var(--font-mono);
		overflow-wrap: anywhere;
	}
</style>
