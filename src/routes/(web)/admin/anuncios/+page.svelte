<script lang="ts">
	import { confirmHelp, reasonHelp } from '$lib/help/admin-common';
	import * as contentHelp from '$lib/help/admin-content';
	import { translationHelp } from '$lib/help/admin-translations';
	// W49 · `/admin/anuncios`: anuncios para una app o para todas, con su ventana y su desactivación (T315; BE-FR-85). Sin JavaScript
	// funciona igual.
	import Banner from '$lib/components/ui/Banner.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import Checkbox from '$lib/components/ui/Checkbox.svelte';
	import Select from '$lib/components/ui/Select.svelte';
	import TextField from '$lib/components/ui/TextField.svelte';
	import { resolve } from '$app/paths';
	import { REASON_MAX_LENGTH, reasonFieldOf } from '$lib/schemas/common/reason';
	import PageHeader from '$lib/components/layout/PageHeader.svelte';
	import Card from '$lib/components/ui/Card.svelte';
	import FormGrid from '$lib/components/ui/FormGrid.svelte';
	import EmptyState from '$lib/components/ui/EmptyState.svelte';
	import TranslationsForm from '$lib/components/admin/TranslationsForm.svelte';
	import * as m from '$lib/paraglide/messages.js';
	import { ANNOUNCEMENT_TRANSLATION_LIMITS } from '$lib/schemas/common/translations';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();
	const errors = $derived<Readonly<Record<string, string>>>(form?.errors ?? {});
	// Lo escrito antes de un fallo, para no perderlo sin JavaScript (UXEF FORM-005): `crear.*` y `guardar.*` según el formulario.
	const values = $derived<Readonly<Record<string, string>>>(form?.values ?? {});
	// Las fechas mal escritas se señalan en el formulario que se envió (crear o editar), con el formato esperado (F-019).
	const editing = $derived('guardar.inicio' in values);
	const dateError = (field: 'inicio' | 'fin', scope: 'crear' | 'guardar'): string =>
		(scope === 'guardar') === editing && errors[field] === 'date_invalid'
			? m.admin_announcements_date_invalid()
			: '';
	const translationFields = [
		{
			key: 'message',
			label: m.admin_translations_field_message(),
			help: translationHelp(),
			maxlength: ANNOUNCEMENT_TRANSLATION_LIMITS.message
		}
	];
	const appNames = $derived(new Map(data.apps.map((app) => [app.id, app.name])));
</script>

<svelte:head>
	<title>{m.admin_announcements_title()}</title>
</svelte:head>

<PageHeader title={m.admin_announcements_title()} description={m.admin_announcements_intro()} />

{#if data.saved !== null}
	<p role="status">
		{m.admin_notice_saved()}
		<a href="{resolve('/admin/auditoria')}/{encodeURIComponent(data.saved)}"
			>{m.admin_notice_audit_link()}</a
		>
	</p>
{/if}

{#if form?.formError}
	<Banner level="critical">{form.formError}</Banner>
{/if}

<Card id="nuevo-anuncio" title={m.admin_announcements_new()}>
	<form method="POST" action="?/crear">
		<FormGrid>
			<div data-span="4">
				<Select
					id="appId"
					help={contentHelp.annAppHelp()}
					name="appId"
					value={values['crear.appId'] ?? ''}
					label={m.admin_announcements_app()}
					options={[
						{ value: '', label: m.admin_announcements_all_apps() },
						...data.apps.map((app) => ({ value: app.id, label: app.name }))
					]}
				/>
			</div>
			<div data-span="2">
				<Select
					id="nivel"
					help={contentHelp.annLevelHelp()}
					name="nivel"
					value={values['crear.nivel'] || 'info'}
					label={m.admin_announcements_level()}
					options={[
						{ value: 'info', label: 'Info' },
						{ value: 'warning', label: 'Aviso' },
						{ value: 'critical', label: 'Crítico' }
					]}
				/>
			</div>
			<div data-span="3">
				<TextField
					id="minVersion"
					help={contentHelp.annMinHelp()}
					name="minVersion"
					width="short"
					autocomplete="off"
					value={values['crear.minVersion'] ?? ''}
					label={m.admin_announcements_min_version()}
					error={errors.minVersion ?? ''}
				/>
			</div>
			<div data-span="3">
				<TextField
					id="maxVersion"
					help={contentHelp.annMaxHelp()}
					name="maxVersion"
					width="short"
					autocomplete="off"
					value={values['crear.maxVersion'] ?? ''}
					label={m.admin_announcements_max_version()}
					error={errors.maxVersion ?? ''}
				/>
			</div>
			<div data-span="12">
				<TextField
					id="mensaje"
					help={contentHelp.annMessageHelp()}
					name="mensaje"
					value={values['crear.mensaje'] ?? ''}
					label={m.admin_announcements_message()}
					error={errors.message ?? ''}
					required
				/>
			</div>
			<div data-span="12">
				<TextField
					id="enlace"
					help={contentHelp.annLinkHelp()}
					name="enlace"
					value={values['crear.enlace'] ?? ''}
					label={m.admin_announcements_link()}
					error={errors.link ?? ''}
				/>
			</div>
			<div data-span="4">
				<TextField
					id="inicio"
					help={contentHelp.annStartHelp()}
					name="inicio"
					width="medium"
					autocomplete="off"
					value={values['crear.inicio'] ?? ''}
					label={m.admin_announcements_starts()}
					error={dateError('inicio', 'crear')}
					required
				/>
			</div>
			<div data-span="4">
				<TextField
					id="fin"
					help={contentHelp.annEndHelp()}
					name="fin"
					width="medium"
					autocomplete="off"
					value={values['crear.fin'] ?? ''}
					label={m.admin_announcements_ends()}
					error={dateError('fin', 'crear')}
				/>
			</div>
			<div data-actions>
				<Button type="submit" formaction="?/previsualizar" variant="secondary"
					>{m.admin_announcements_preview()}</Button
				>
				<Button type="submit" variant="primary">{m.admin_announcements_submit()}</Button>
			</div>
		</FormGrid>
	</form>
</Card>

{#if form?.preview}
	<Card id="vista-previa-anuncio" title={m.admin_announcements_preview_title()}>
		<p>
			{form.preview.level} · {form.preview.message}{form.preview.link
				? ` · ${form.preview.link}`
				: ''}
		</p>
		<p>{m.admin_announcements_preview_note()}</p>
	</Card>
{/if}

<Card>
	<details open={'guardar.anuncioId' in values}>
		<summary>{m.admin_announcements_edit()}</summary>
		<p>{m.admin_announcements_edit_hint()}</p>
		<form method="POST" action="?/guardar">
			<FormGrid>
				<div data-span="4">
					<TextField
						id="editar-id"
						help={contentHelp.annIdHelp()}
						name="anuncioId"
						value={values['guardar.anuncioId'] ?? ''}
						label={m.admin_announcements_id()}
						required
					/>
				</div>
				<div data-span="4">
					<Select
						id="editar"
						help={contentHelp.annAppHelp()}
						name="appId"
						value={values['guardar.appId'] ?? ''}
						label={m.admin_announcements_app()}
						options={[
							{ value: '', label: m.admin_announcements_all_apps() },
							...data.apps.map((app) => ({ value: app.id, label: app.name }))
						]}
					/>
				</div>
				<div data-span="4">
					<Select
						id="editar-nivel"
						help={contentHelp.annLevelHelp()}
						name="nivel"
						value={values['guardar.nivel'] || 'info'}
						label={m.admin_announcements_level()}
						options={[
							{ value: 'info', label: 'Info' },
							{ value: 'warning', label: 'Aviso' },
							{ value: 'critical', label: 'Crítico' }
						]}
					/>
				</div>
				<div data-span="12">
					<TextField
						id="editar-mensaje"
						help={contentHelp.annMessageHelp()}
						name="mensaje"
						value={values['guardar.mensaje'] ?? ''}
						label={m.admin_announcements_message()}
						required
					/>
				</div>
				<div data-span="12">
					<TextField
						id="editar-enlace"
						help={contentHelp.annLinkHelp()}
						name="enlace"
						value={values['guardar.enlace'] ?? ''}
						label={m.admin_announcements_link()}
					/>
				</div>
				<div data-span="3">
					<TextField
						id="editar-inicio"
						help={contentHelp.annStartHelp()}
						name="inicio"
						width="medium"
						autocomplete="off"
						value={values['guardar.inicio'] ?? ''}
						label={m.admin_announcements_starts()}
						error={dateError('inicio', 'guardar')}
						required
					/>
				</div>
				<div data-span="3">
					<TextField
						id="editar-fin"
						help={contentHelp.annEndHelp()}
						name="fin"
						width="medium"
						autocomplete="off"
						value={values['guardar.fin'] ?? ''}
						label={m.admin_announcements_ends()}
						error={dateError('fin', 'guardar')}
					/>
				</div>
				<div data-span="3">
					<TextField
						id="editar-minVersion"
						help={contentHelp.annMinHelp()}
						name="minVersion"
						width="short"
						autocomplete="off"
						value={values['guardar.minVersion'] ?? ''}
						label={m.admin_announcements_min_version()}
					/>
				</div>
				<div data-span="3">
					<TextField
						id="editar-maxVersion"
						help={contentHelp.annMaxHelp()}
						name="maxVersion"
						width="short"
						autocomplete="off"
						value={values['guardar.maxVersion'] ?? ''}
						label={m.admin_announcements_max_version()}
					/>
				</div>
				<div data-actions>
					<Button type="submit" variant="primary">{m.admin_announcements_save()}</Button>
				</div>
			</FormGrid>
		</form>
	</details>
</Card>

<Card id="lista-anuncios" title={m.admin_announcements_title()}>
	{#if data.announcements.length === 0}
		<EmptyState variant="empty" title={m.admin_announcements_empty()} />
	{:else}
		<ul>
			{#each data.announcements as row (row.id)}
				<li>
					{row.appId ? (appNames.get(row.appId) ?? row.appId) : m.admin_announcements_all_apps()} · {row.level}
					· {row.message} · <code>{row.id}</code>
					({row.active ? m.admin_announcements_active() : m.admin_announcements_inactive()})
					<details open={form?.scope === `traducciones:${row.id}`}>
						<summary>{m.admin_translations_title()}</summary>
						<TranslationsForm
							action="?/guardarTraducciones"
							scope={`traducciones:${row.id}`}
							fields={translationFields}
							values={row.translations}
							hidden={{ anuncioId: row.id }}
							{form}
						/>
					</details>
					{#if row.active}
						<form method="POST" action="?/desactivar">
							<input type="hidden" name="anuncioId" value={row.id} /><FormGrid>
								<div data-span="8">
									<TextField
										id={`motivo-anuncio-${row.id}`}
										help={reasonHelp()}
										name="motivo"
										label={m.admin_announcements_reason()}
										required
										maxlength={REASON_MAX_LENGTH}
										{...reasonFieldOf(form, `desactivar:${row.id}`)}
									/>
								</div>
								<div data-span="4" data-align="end">
									<Checkbox
										id={`confirmado-anuncio-${row.id}`}
										helpSubject={m.admin_announcements_confirm()}
										help={confirmHelp()}
										name="confirmado"
										value="true">{m.admin_announcements_confirm()}</Checkbox
									>
								</div>
								<div data-actions>
									<Button type="submit" variant="secondary"
										>{m.admin_announcements_deactivate()}</Button
									>
								</div>
							</FormGrid>
						</form>
					{/if}
				</li>
			{/each}
		</ul>
	{/if}
</Card>

<style>
	summary {
		min-height: 44px;
		display: flex;
		align-items: center;
		cursor: pointer;
		font-size: var(--font-size-lg);
		font-weight: var(--font-weight-subtitle);
	}

	ul {
		margin: 0;
		padding: 0;
		list-style: none;
	}

	li {
		display: grid;
		gap: var(--space-3);
		padding-block: var(--space-3);
		border-top: 1px solid var(--border-subtle);
		overflow-wrap: anywhere;
	}

	li:first-child {
		border-top: none;
	}
</style>
