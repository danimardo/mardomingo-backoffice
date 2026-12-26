<script lang="ts">
	import { confirmHelp, reasonHelp } from '$lib/help/admin-common';
	import * as contentHelp from '$lib/help/admin-content';
	// W48 · `/admin/legal`: versiones vigentes y publicación de una nueva (T314; BE-FR-70). Sin JavaScript funciona igual.
	import Banner from '$lib/components/ui/Banner.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import Checkbox from '$lib/components/ui/Checkbox.svelte';
	import Textarea from '$lib/components/ui/Textarea.svelte';
	import TextField from '$lib/components/ui/TextField.svelte';
	import { formStateOf } from '$lib/components/accounts/form-state';
	import { resolve } from '$app/paths';
	import PageHeader from '$lib/components/layout/PageHeader.svelte';
	import Card from '$lib/components/ui/Card.svelte';
	import FormGrid from '$lib/components/ui/FormGrid.svelte';
	import DataTable from '$lib/components/ui/DataTable.svelte';
	import Chip from '$lib/components/ui/Chip.svelte';
	import * as m from '$lib/paraglide/messages.js';
	import { reasonFieldOf, REASON_MAX_LENGTH } from '$lib/schemas/common/reason';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();
	const errors = $derived<Readonly<Record<string, string>>>(form?.errors ?? {});
	// Tras un fallo se vuelve a pintar lo escrito (también sin JavaScript), solo en el formulario que falló.
	const englishForm = $derived(form !== null && 'scope' in form && form.scope === 'ingles');
	const state = $derived(formStateOf(englishForm ? null : form));
	const english = $derived(formStateOf(englishForm ? form : null));
	const writtenContent = $derived(String(state.values.contenido ?? ''));

	const columns = [
		{ key: 'document', label: m.admin_legal_col_document() },
		{ key: 'version', label: m.admin_legal_col_version() },
		{ key: 'reacceptance', label: m.admin_legal_col_reacceptance() },
		{ key: 'english', label: m.admin_legal_col_english() }
	];
	const rows = $derived(
		data.documents.map((doc) => [
			doc.document,
			doc.version ?? m.admin_legal_none(),
			doc.requiresReacceptance ? m.admin_legal_reacceptance() : '',
			doc.version === null
				? ''
				: doc.english
					? m.admin_legal_english_published()
					: m.admin_legal_english_missing()
		])
	);
</script>

<svelte:head>
	<title>{m.admin_legal_title()}</title>
</svelte:head>

<PageHeader title={m.admin_legal_title()} description={m.admin_legal_intro()} />

{#if data.saved !== null}
	<p role="status">
		{m.admin_notice_saved()}
		<a href="{resolve('/admin/auditoria')}/{encodeURIComponent(data.saved)}"
			>{m.admin_notice_audit_link()}</a
		>
	</p>
{/if}

{#if form?.formError}
	<Banner level="critical">{m.admin_legal_error()}</Banner>
{/if}

<Card id="vigentes" title={m.admin_legal_current()}>
	<DataTable caption={m.admin_legal_current()} hideCaption {columns} {rows}>
		{#snippet cell(value: string, key: string)}
			{#if key === 'document'}
				<code>{value}</code>
			{:else if key === 'reacceptance' && value !== ''}
				<Chip tone="warn">{value}</Chip>
			{:else}
				{value}
			{/if}
		{/snippet}
	</DataTable>
</Card>

<Card id="publicar" title={m.admin_legal_publish()}>
	<form method="POST" action="?/publicar">
		<FormGrid>
			<div data-span="6">
				<TextField
					id="documento"
					help={contentHelp.legalDocumentHelp()}
					name="documento"
					label={m.admin_legal_document()}
					hint="terms, privacy, aup, cookies…"
					value={String(state.values.documento ?? '')}
					error={englishForm ? '' : (errors.documento ?? '')}
					required
				/>
			</div>
			<div data-span="6">
				<TextField
					id="version"
					help={contentHelp.legalVersionHelp()}
					name="version"
					label={m.admin_legal_version()}
					hint="AAAA-MM-DD"
					value={String(state.values.version ?? '')}
					required
				/>
			</div>
			<!-- Id propio: `contenido` lo usa el <main> del layout (salto al contenido). -->
			<div data-span="12">
				<Textarea
					mono
					id="contenido-documento"
					help={contentHelp.legalContentHelp()}
					name="contenido"
					label={m.admin_legal_content()}
					rows={16}
					required
					value={writtenContent}
				/>
			</div>
			<div data-span="12">
				<Checkbox
					id="requiereReaceptacion"
					helpSubject={m.admin_legal_require_reacceptance()}
					help={contentHelp.legalReacceptHelp()}
					name="requiereReaceptacion"
					value="true">{m.admin_legal_require_reacceptance()}</Checkbox
				>
			</div>
			<div data-span="12">
				<Checkbox
					id="confirmado"
					helpSubject={m.admin_legal_confirm()}
					help={confirmHelp()}
					name="confirmado"
					value="true">{m.admin_legal_confirm()}</Checkbox
				>
			</div>
			<div data-actions>
				<Button type="submit" variant="primary">{m.admin_legal_submit()}</Button>
			</div>
		</FormGrid>
	</form>
</Card>

<Card id="ingles" title={m.admin_legal_english_title()}>
	<p>{m.admin_legal_english_intro()}</p>
	<form method="POST" action="?/publicarIngles">
		<FormGrid>
			<div data-span="6">
				<TextField
					id="ingles-documento"
					help={contentHelp.legalEnDocumentHelp()}
					name="documento"
					label={m.admin_legal_english_document()}
					hint="terms, privacy, aup, cookies…"
					value={String(english.values.documento ?? '')}
					error={englishForm ? (errors.documento ?? '') : ''}
					required
				/>
			</div>
			<div data-span="6">
				<TextField
					id="ingles-version"
					help={contentHelp.legalEnVersionHelp()}
					name="version"
					label={m.admin_legal_english_version()}
					hint="AAAA-MM-DD"
					value={String(english.values.version ?? '')}
					required
				/>
			</div>
			<div data-span="12">
				<Textarea
					mono
					id="ingles-contenido"
					help={contentHelp.legalEnContentHelp()}
					name="contenido"
					label={m.admin_legal_english_content()}
					rows={16}
					required
					value={String(english.values.contenido ?? '')}
				/>
			</div>
			<div data-span="12">
				<TextField
					id="ingles-motivo"
					help={reasonHelp()}
					name="motivo"
					label={m.admin_legal_english_reason()}
					required
					maxlength={REASON_MAX_LENGTH}
					{...reasonFieldOf(form, 'ingles')}
				/>
			</div>
			<div data-span="12">
				<Checkbox
					id="ingles-confirmado"
					helpSubject={m.admin_legal_english_confirm()}
					help={confirmHelp()}
					name="confirmado"
					value="true">{m.admin_legal_english_confirm()}</Checkbox
				>
			</div>
			<div data-actions>
				<Button type="submit" variant="secondary">{m.admin_legal_english_submit()}</Button>
			</div>
		</FormGrid>
	</form>
</Card>

<style>
	code {
		font-family: var(--font-mono);
		overflow-wrap: anywhere;
	}
</style>
