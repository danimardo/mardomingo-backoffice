<script lang="ts">
	import { confirmHelp, reasonHelp } from '$lib/help/admin-common';
	import * as fileHelp from '$lib/help/admin-app-file';
	// W42 · predeterminados de una app: edición en JSON validada por el esquema de sincronización (T312; BE-FR-42). No modifica cuentas.
	// Exige motivo y confirmación (BE-FR-55; C-41). Avisa si el esquema vigente ya no admite alguna categoría (C-45). Sin
	// JavaScript funciona igual.
	import { resolve } from '$app/paths';
	import Banner from '$lib/components/ui/Banner.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import Checkbox from '$lib/components/ui/Checkbox.svelte';
	import Textarea from '$lib/components/ui/Textarea.svelte';
	import TextField from '$lib/components/ui/TextField.svelte';
	import { REASON_MAX_LENGTH, reasonFieldOf } from '$lib/schemas/common/reason';
	import PageHeader from '$lib/components/layout/PageHeader.svelte';
	import Card from '$lib/components/ui/Card.svelte';
	import FormGrid from '$lib/components/ui/FormGrid.svelte';
	import * as m from '$lib/paraglide/messages.js';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();
	const errors = $derived<Readonly<Record<string, string>>>(form?.errors ?? {});
	// Tras un fallo se vuelve a pintar lo escrito, no el documento guardado.
	const category = $derived(form && 'category' in form ? form.category : undefined);
	const written = $derived(form?.values.datos ?? data.defaultsJson);
</script>

<svelte:head>
	<title>{m.admin_defaults_title()}</title>
</svelte:head>

<PageHeader
	title={`${m.admin_defaults_title()}: ${data.app.name}`}
	description={m.admin_defaults_intro()}
>
	{#snippet actions()}
		<Button href={resolve(`/admin/apps/${data.app.slug}`)} variant="ghost">{data.app.name}</Button>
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
	<Banner level="critical">{m.admin_defaults_error()}</Banner>
{/if}

<Card
	><form method="POST" action="?/guardarPredeterminados">
		<FormGrid>
			<div data-span="12">
				<Textarea
					mono
					id="datos"
					help={fileHelp.defaultsDataHelp()}
					name="datos"
					label={m.admin_defaults_json()}
					rows={16}
					value={written}
					error={errors.datos
						? category
							? m.admin_defaults_json_category_invalid({ category })
							: m.admin_defaults_json_invalid()
						: ''}
				/>
			</div>
			<div data-span="8">
				<TextField
					id="motivo"
					help={reasonHelp()}
					name="motivo"
					label={m.admin_defaults_reason()}
					required
					maxlength={REASON_MAX_LENGTH}
					{...reasonFieldOf(form)}
				/>
			</div>
			<div data-span="4" data-align="end">
				<Checkbox
					id="confirmado"
					helpSubject={m.admin_defaults_confirm()}
					help={confirmHelp()}
					name="confirmado"
					value="true">{m.admin_defaults_confirm()}</Checkbox
				>
			</div>
			<div data-actions>
				<Button type="submit" variant="primary">{m.admin_defaults_save()}</Button><Button
					href={resolve(`/admin/apps/${data.app.slug}/predeterminados/copiar`)}
					variant="ghost">{m.admin_defaults_copy_link()}</Button
				>
			</div>
		</FormGrid>
	</form></Card
>
