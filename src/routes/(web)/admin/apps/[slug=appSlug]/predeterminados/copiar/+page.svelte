<script lang="ts">
	import { confirmHelp, reasonHelp } from '$lib/help/admin-common';
	import * as fileHelp from '$lib/help/admin-app-file';
	// W43 · copiar de la cuenta propia a los predeterminados (T312; BE-FR-42 CA3–CA4; D03). Una casilla por elemento, sin preselección. Solo
	// se sustituyen las categorías con algún elemento marcado; las demás se conservan (C-40). Exige motivo y confirmación
	// (BE-FR-55; C-41). Sin JavaScript funciona igual.
	import { resolve } from '$app/paths';
	import PageHeader from '$lib/components/layout/PageHeader.svelte';
	import Banner from '$lib/components/ui/Banner.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import Card from '$lib/components/ui/Card.svelte';
	import Checkbox from '$lib/components/ui/Checkbox.svelte';
	import CheckboxGroup from '$lib/components/ui/CheckboxGroup.svelte';
	import EmptyState from '$lib/components/ui/EmptyState.svelte';
	import FormGrid from '$lib/components/ui/FormGrid.svelte';
	import TextField from '$lib/components/ui/TextField.svelte';
	import { REASON_MAX_LENGTH, reasonFieldOf } from '$lib/schemas/common/reason';
	import * as m from '$lib/paraglide/messages.js';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();
</script>

<svelte:head>
	<title>{m.admin_defaults_copy_title()}</title>
</svelte:head>

<PageHeader
	title={`${m.admin_defaults_copy_title()}: ${data.app.name}`}
	description={m.admin_defaults_copy_intro()}
/>

<div class="stack">
	{#if form?.formError}
		<Banner level="critical"
			>{form.formError === 'NOTHING_SELECTED'
				? m.admin_defaults_nothing_selected()
				: m.admin_defaults_error()}</Banner
		>
	{/if}

	<form method="GET" action={resolve(`/admin/apps/${data.app.slug}/predeterminados/copiar`)}>
		<input type="hidden" name="vista" value="propia" />
		<Button type="submit" variant="secondary">{m.admin_defaults_preview()}</Button>
	</form>

	{#if data.preview && data.categories.length === 0}
		<EmptyState variant="empty" title={m.admin_defaults_no_data()} />
	{/if}

	{#if data.categories.length > 0}
		<Card>
			<!-- `vista=propia` en la acción: si se rechaza, la página vuelve a listar las categorías y el formulario (C-55). -->
			<form method="POST" action="?vista=propia&/copiar">
				<FormGrid>
					{#each data.categories as category (category.category)}
						<div data-span="6">
							<CheckboxGroup
								id={`sel-${category.category}`}
								help={fileHelp.defaultsElementsHelp()}
								name={`sel:${category.category}`}
								legend={category.category}
								description={category.personal
									? m.admin_defaults_personal_warning({ category: category.category })
									: ''}
								options={category.elements.map((element) => ({ value: element, label: element }))}
							/>
						</div>
					{/each}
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
						<Button type="submit" variant="primary">{m.admin_defaults_copy_submit()}</Button>
					</div>
				</FormGrid>
			</form>
		</Card>
	{/if}
</div>

<style>
	.stack {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--space-5);
	}
</style>
