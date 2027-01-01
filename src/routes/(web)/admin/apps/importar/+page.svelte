<script lang="ts">
	import { reasonHelp } from '$lib/help/admin-common';
	import * as fileHelp from '$lib/help/admin-app-file';
	import * as opHelp from '$lib/help/admin-operations';
	// W39b · `/admin/apps/importar` (spec 005): subir el fichero de una app, ver la vista previa, ajustar el dinero y confirmar. Cada
	// paso es un formulario que funciona sin JavaScript; el servidor revalida todo al confirmar. Muestra solo códigos de error
	// traducidos, nunca el contenido del fichero.
	import { resolve } from '$app/paths';
	import Banner from '$lib/components/ui/Banner.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import Checkbox from '$lib/components/ui/Checkbox.svelte';
	import ErrorSummary from '$lib/components/ui/ErrorSummary.svelte';
	import FileField from '$lib/components/ui/FileField.svelte';
	import TextField from '$lib/components/ui/TextField.svelte';
	import Textarea from '$lib/components/ui/Textarea.svelte';
	import PageHeader from '$lib/components/layout/PageHeader.svelte';
	import Card from '$lib/components/ui/Card.svelte';
	import FormGrid from '$lib/components/ui/FormGrid.svelte';
	import * as m from '$lib/paraglide/messages.js';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	const CODE_TEXT: Readonly<Record<string, () => string>> = {
		invalid_json: m.admin_import_code_invalid_json,
		unknown_field: m.admin_import_code_unknown_field,
		format_version: m.admin_import_code_format_version,
		duplicate_key: m.admin_import_code_duplicate_key,
		mode_unsupported: m.admin_import_code_mode_unsupported,
		reasoning_effort_kind_mismatch: m.admin_import_code_reasoning_effort_kind_mismatch,
		too_large: m.admin_import_code_too_large,
		too_many_operations: m.admin_import_code_too_many_operations,
		empty: m.admin_import_code_empty,
		invalid: m.admin_import_code_invalid,
		required: m.admin_import_code_required,
		invalid_type: m.admin_import_code_invalid_type,
		out_of_range: m.admin_import_code_out_of_range,
		invalid_format: m.admin_import_code_invalid_format,
		invalid_value: m.admin_import_code_invalid_value,
		invalid_key: m.admin_import_code_invalid_key,
		invalid_slug: m.admin_import_code_invalid_slug,
		invalid_version: m.admin_import_code_invalid_version,
		enforce_version_needs_min: m.admin_import_code_enforce_version_needs_min,
		max_output_tokens_required: m.admin_import_code_max_output_tokens_required,
		transcription_config_mismatch: m.admin_import_code_transcription_config_mismatch,
		speech_config_mismatch: m.admin_import_code_speech_config_mismatch,
		fallback_repeats_model: m.admin_import_code_fallback_repeats_model,
		model_unknown: m.admin_import_code_model_unknown,
		model_not_speech: m.admin_operation_model_error_speech,
		cost_required: m.admin_import_code_cost_required,
		cost_above_max: m.admin_import_code_cost_above_max,
		margin_below_min: m.admin_import_code_margin_below_min,
		margin_above_max: m.admin_import_code_margin_above_max,
		limit_above_global: m.admin_import_code_limit_above_global,
		active_needs_model: m.admin_import_code_active_needs_model,
		catalog_unavailable: m.admin_import_code_catalog_unavailable
	};

	function codeText(code: string): string {
		return (CODE_TEXT[code] ?? m.admin_import_code_invalid)();
	}

	const view = $derived(form !== null && 'view' in form ? form.view : null);
	const rejection = $derived(form !== null && 'rejection' in form ? form.rejection : null);
	const formError = $derived(form !== null && 'formError' in form ? form.formError : null);

	const formErrorText = $derived(
		formError === 'reason'
			? m.admin_import_error_reason()
			: formError === 'import'
				? m.admin_import_error_import()
				: formError === 'nothing_to_add'
					? m.admin_import_error_nothing_to_add()
					: formError !== null
						? m.admin_import_error_generic()
						: ''
	);

	/** Campo editable al que apunta una incidencia (ruta `operations[i].…`); lo no editable apunta al título de la operación. */
	function fieldIdOf(index: number, path: string): string {
		const at = String(index);
		if (path.endsWith('transcription_config.primary.model')) return `op-${at}-principal`;
		if (path.endsWith('transcription_config.backup.model')) return `op-${at}-respaldo`;
		if (path.endsWith('proposal.model')) return `op-${at}-modelo`;
		if (path.includes('proposal.fallback_models')) return `op-${at}-respaldos`;
		if (path.endsWith('proposal.max_cost_micro')) return `op-${at}-tope`;
		if (path.endsWith('proposal.margin_ppm')) return `op-${at}-margen`;
		return `op-titulo-${at}`;
	}

	/** Errores por campo (id del campo → mensaje), para el resumen y para cada campo. */
	const fieldErrors = $derived.by<Record<string, string>>(() => {
		const errors: Record<string, string> = {};
		if (view === null) return errors;
		for (const operation of view.plan.operations) {
			for (const issue of operation.issues) {
				errors[fieldIdOf(operation.index, issue.path)] ??=
					`${operation.name}: ${codeText(issue.code)}`;
			}
		}
		if (formError === 'reason') errors['motivo'] = m.admin_import_error_reason();
		return errors;
	});

	const canConfirm = $derived(
		view !== null && !view.plan.nothingToAdd && view.plan.errors.length === 0
	);
	const planErrors = $derived(view === null ? [] : view.plan.errors);
</script>

<svelte:head>
	<title>{m.admin_import_title()}</title>
</svelte:head>

<PageHeader title={m.admin_import_title()} description={m.admin_import_intro()}>
	{#snippet actions()}
		<Button href={resolve('/admin/apps')} variant="ghost">{m.admin_import_back()}</Button>
	{/snippet}
</PageHeader>

<Card id="ayuda" title={m.admin_import_help_heading()}>
	<p>{m.admin_import_help_intro({ version: data.formatVersion })}</p>
	<div class="buttons">
		<Button href={resolve('/admin/apps/importar/guia')} download variant="secondary"
			>{m.admin_import_guide_link()}</Button
		>
		<Button href={resolve('/admin/apps/importar/esquema')} download variant="secondary"
			>{m.admin_import_schema_link()}</Button
		>
	</div>
</Card>

{#if rejection !== null}
	<Banner level="critical">
		<strong>{m.admin_import_rejected_heading()}</strong>
		<span>{m.admin_import_rejected_intro()}</span>
	</Banner>
	<ul>
		{#each rejection.issues as issue, position (position)}
			<li>
				{#if issue.path !== ''}<code>{issue.path}</code>:
				{/if}{codeText(issue.code)}
			</li>
		{/each}
	</ul>
{/if}

<Card id="subir" title={m.admin_import_upload_heading()}>
	<form method="POST" action="?/previsualizar" enctype="multipart/form-data">
		<FileField
			id="fichero"
			help={fileHelp.importFileHelp()}
			name="fichero"
			label={m.admin_import_file_label()}
			accept=".json,application/json"
			hint={m.admin_import_file_hint({ kb: data.maxKb })}
		/>
		<Textarea
			id="texto"
			help={fileHelp.importTextHelp()}
			name="texto"
			label={m.admin_import_text_label()}
			hint={m.admin_import_text_hint()}
			rows={8}
		/>
		<div class="buttons">
			<Button type="submit" variant="primary">{m.admin_import_preview_button()}</Button>
		</div>
	</form>
</Card>

{#if view !== null}
	<Card id="vista-previa" title={m.admin_import_preview_heading()}>
		{#if formErrorText !== ''}
			<ErrorSummary errors={fieldErrors} formError={formErrorText} />
		{:else if Object.keys(fieldErrors).length > 0}
			<ErrorSummary errors={fieldErrors} formError={m.admin_import_issues_title()} />
		{/if}

		{#if view.plan.app.exists}
			<Banner level="info">{m.admin_import_app_exists({ slug: view.plan.app.slug })}</Banner>
			{#if view.plan.app.differences.length > 0}
				<p>{m.admin_import_app_differences({ fields: view.plan.app.differences.join(', ') })}</p>
			{/if}
			{#if view.plan.sync.differs}
				<p>{m.admin_import_sync_differs()}</p>
			{/if}
		{:else}
			<Banner level="info">{m.admin_import_app_new({ slug: view.plan.app.slug })}</Banner>
		{/if}

		{#each planErrors as error, position (position)}
			<Banner level="critical">{codeText(error.code)}</Banner>
		{/each}

		{#if view.plan.nothingToAdd}
			<Banner level="warning">{m.admin_import_nothing_to_add()}</Banner>
		{/if}

		<form method="POST" action="?/confirmar">
			<input type="hidden" name="documento" value={view.documento} />

			<h3>{m.admin_import_operations_heading()}</h3>
			{#if view.plan.operations.length === 0}
				<p>{m.admin_import_no_operations()}</p>
			{/if}
			<ul class="operations">
				{#each view.plan.operations as operation (operation.key)}
					<li>
						<article class="operation" aria-labelledby={`op-titulo-${String(operation.index)}`}>
							<h4 id={`op-titulo-${String(operation.index)}`}>
								{operation.name} (<code>{operation.key}</code>)
							</h4>
							<p>
								{m.admin_import_op_kind({ kind: operation.kind })} ·
								<strong
									>{operation.status === 'add'
										? m.admin_import_op_add()
										: m.admin_import_op_exists()}</strong
								>
							</p>
							{#if operation.status === 'exists' && operation.differences.length > 0}
								<p>{m.admin_import_op_differs({ fields: operation.differences.join(', ') })}</p>
							{/if}
							{#if operation.status === 'add'}
								{@const at = String(operation.index)}
								<FormGrid
									><div data-span="12">
										<Checkbox
											id={`op-${at}-activa`}
											helpSubject={`${m.admin_import_op_active()}: ${operation.name}`}
											help={fileHelp.importActiveHelp()}
											name={`op.${operation.key}.activa`}
											value="true"
											checked={operation.effective.active}
										>
											{m.admin_import_op_active()}
										</Checkbox>
										<p class="hint">{m.admin_import_op_active_hint()}</p>
									</div>
									<div data-span="6">
										<TextField
											id={`op-${at}-modelo`}
											help={opHelp.modelHelp()}
											name={`op.${operation.key}.modelo`}
											label={m.admin_import_op_model()}
											value={operation.effective.model ?? ''}
											error={fieldErrors[`op-${at}-modelo`] ?? ''}
										/>
									</div>
									<div data-span="6">
										<Textarea
											id={`op-${at}-respaldos`}
											help={fileHelp.importFallbacksHelp()}
											name={`op.${operation.key}.respaldos`}
											label={m.admin_import_op_fallbacks()}
											hint={m.admin_import_op_fallbacks_hint()}
											value={operation.effective.fallbackModels.join('\n')}
											rows={2}
											error={fieldErrors[`op-${at}-respaldos`] ?? ''}
										/>
									</div>
									<div data-span="3">
										<TextField
											id={`op-${at}-tope`}
											help={opHelp.maxCostHelp()}
											name={`op.${operation.key}.tope`}
											label={m.admin_import_op_cost()}
											hint={m.admin_import_op_cost_hint({ max: data.maxCostMicro })}
											inputmode="numeric"
											width="medium"
											value={operation.effective.maxCostMicro === null
												? ''
												: String(operation.effective.maxCostMicro)}
											error={fieldErrors[`op-${at}-tope`] ?? ''}
										/>
									</div>
									<div data-span="3">
										<TextField
											id={`op-${at}-margen`}
											help={fileHelp.importMarginHelp()}
											name={`op.${operation.key}.margen`}
											label={m.admin_import_op_margin()}
											hint={m.admin_import_op_margin_hint({ max: data.maxMarginPpm })}
											inputmode="numeric"
											width="medium"
											value={operation.effective.marginPpm === null
												? ''
												: String(operation.effective.marginPpm)}
											error={fieldErrors[`op-${at}-margen`] ?? ''}
										/>
									</div>
									<div data-span="3">
										<TextField
											id={`op-${at}-estimado`}
											help={fileHelp.importEstimatedHelp()}
											name={`op.${operation.key}.estimado`}
											label={m.admin_import_op_estimated()}
											hint={m.admin_import_op_estimated_hint()}
											inputmode="numeric"
											width="medium"
											value={operation.effective.estimatedMaxCostMicroUsd === null
												? ''
												: String(operation.effective.estimatedMaxCostMicroUsd)}
										/>
									</div>
									{#if operation.effective.primaryModel !== null}
										<div data-span="6">
											<TextField
												id={`op-${at}-principal`}
												help={fileHelp.importPrimaryHelp()}
												name={`op.${operation.key}.principal`}
												label={m.admin_import_op_primary()}
												value={operation.effective.primaryModel}
												error={fieldErrors[`op-${at}-principal`] ?? ''}
											/>
										</div>
										<div data-span="6">
											<TextField
												id={`op-${at}-respaldo`}
												help={fileHelp.importBackupHelp()}
												name={`op.${operation.key}.respaldo`}
												label={m.admin_import_op_backup()}
												value={operation.effective.backupModel ?? ''}
												error={fieldErrors[`op-${at}-respaldo`] ?? ''}
											/>
										</div>
									{/if}
								</FormGrid>
							{/if}
						</article>
					</li>
				{/each}
			</ul>

			{#if canConfirm}
				<Card id="confirmacion" title={m.admin_import_confirm_heading()}>
					<TextField
						id="motivo"
						help={reasonHelp()}
						name="motivo"
						label={m.admin_import_reason_label()}
						hint={m.admin_import_reason_hint()}
						value={view.motivo}
						maxlength={500}
						error={fieldErrors['motivo'] ?? ''}
						required
					/>
					<div class="buttons">
						<Button type="submit" variant="primary">{m.admin_import_confirm_button()}</Button>
					</div>
				</Card>
			{/if}
		</form>
	</Card>
{/if}

<style>
	.buttons {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-3);
	}

	form {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--space-4);
	}

	.operations {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--space-4);
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.operation {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--space-3);
		padding: var(--space-4);
		border: 1px solid var(--border-default);
		border-radius: var(--radius-lg);
	}

	h3,
	h4,
	p {
		margin: 0;
	}

	code {
		overflow-wrap: anywhere;
	}

	.hint {
		font-size: var(--font-size-sm);
		color: var(--text-muted);
	}
</style>
