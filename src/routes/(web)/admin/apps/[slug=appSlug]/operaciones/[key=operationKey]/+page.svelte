<script lang="ts">
	import FieldHelp from '$lib/components/ui/FieldHelp.svelte';
	import * as figureHelp from '$lib/help/admin-figures';
	import { confirmHelp, reasonHelp } from '$lib/help/admin-common';
	import * as opHelp from '$lib/help/admin-operations';
	import { translationHelp } from '$lib/help/admin-translations';
	// W41 · `/admin/apps/[slug]/operaciones/[key]`: ficha de una operación de IA y su activación (T311; BE-FR-77). La comprobación
	// del modelo viene del catálogo guardado. Sin JavaScript funciona igual.
	import PageHeader from '$lib/components/layout/PageHeader.svelte';
	import Banner from '$lib/components/ui/Banner.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import Card from '$lib/components/ui/Card.svelte';
	import Checkbox from '$lib/components/ui/Checkbox.svelte';
	import DetailList from '$lib/components/ui/DetailList.svelte';
	import FormGrid from '$lib/components/ui/FormGrid.svelte';
	import Select from '$lib/components/ui/Select.svelte';
	import Textarea from '$lib/components/ui/Textarea.svelte';
	import TextField from '$lib/components/ui/TextField.svelte';
	import { formStateOf } from '$lib/components/accounts/form-state';
	import { resolve } from '$app/paths';
	import { REASON_MAX_LENGTH, reasonFieldOf } from '$lib/schemas/common/reason';
	import TranslationsForm from '$lib/components/admin/TranslationsForm.svelte';
	import * as m from '$lib/paraglide/messages.js';
	import { OPERATION_TRANSLATION_LIMITS } from '$lib/schemas/common/translations';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();
	const translationFields = [
		{
			key: 'name',
			label: m.admin_translations_field_name(),
			help: translationHelp(),
			maxlength: OPERATION_TRANSLATION_LIMITS.name
		},
		{
			key: 'groupLabel',
			label: m.admin_translations_field_group(),
			help: translationHelp(),
			maxlength: OPERATION_TRANSLATION_LIMITS.groupLabel
		}
	];
	// Tras un fallo de la plantilla se vuelve a pintar lo escrito (también sin JavaScript) y el error se enlaza al campo.
	const state = $derived(formStateOf(form));
	const templateWritten = $derived(String(state.values.plantilla ?? ''));
	// Error del modelo: la causa la da el servidor como código (`apps` y `ai`) y aquí se traduce a qué hay que corregir.
	const MODEL_ERRORS: Readonly<Record<string, () => string>> = {
		model_required: m.validation_required,
		model_unknown: m.admin_operation_model_error_unknown,
		model_incapable: m.admin_operation_model_error_incapable,
		no_price: m.admin_operation_model_error_price,
		model_not_speech: m.admin_operation_model_error_speech,
		model_is_fallback: m.admin_operation_model_error_fallback
	};
	const modelError = $derived(
		state.errors.modelo ? (MODEL_ERRORS[state.errors.modelo] ?? m.validation_invalid)() : ''
	);
	const modelWritten = $derived(String(state.values.modelo ?? data.operation.model ?? ''));
	const templateError = $derived(state.errors.plantilla ? m.validation_invalid() : '');
</script>

<svelte:head>
	<title>{m.admin_operation_title()}</title>
</svelte:head>

<PageHeader title={`${m.admin_operation_title()}: ${data.operation.key}`}>
	{#snippet actions()}
		<Button href={resolve(`/admin/apps/${data.app.slug}`)} variant="ghost"
			>{m.admin_operation_back()}</Button
		>
	{/snippet}
</PageHeader>

<div class="stack">
	{#if data.saved !== null}
		<p role="status">
			{m.admin_notice_saved()}
			<a href="{resolve('/admin/auditoria')}/{encodeURIComponent(data.saved)}"
				>{m.admin_notice_audit_link()}</a
			>
		</p>
	{/if}

	{#if form?.formError}
		<Banner level="critical">{m.admin_operation_error()}</Banner>
	{/if}

	<Card id="estado" title={m.admin_operation_status()}>
		<DetailList
			items={[
				{ label: m.admin_operation_app(), value: data.app.name },
				{ label: m.admin_apps_operation_kind(), value: data.operation.kind, mono: true },
				{
					label: m.admin_import_op_model(),
					value: data.operation.model ?? m.admin_operation_no_model(),
					mono: true
				},
				{
					label: m.admin_operation_status(),
					value: data.operation.active ? m.admin_operation_active() : m.admin_operation_inactive()
				}
			]}
		/>
		{#if data.rejection}
			<Banner level="warning">{m.admin_operation_rejection()}: {data.rejection}</Banner>
		{/if}
	</Card>

	{#if !data.operation.active}
		<Card id="activar" title={m.admin_operation_activate()}>
			<form method="POST" action="?/activar">
				<FormGrid>
					<div data-span="8">
						<TextField
							id="motivo"
							help={reasonHelp()}
							name="motivo"
							label={m.admin_operation_reason()}
							required
							maxlength={REASON_MAX_LENGTH}
							{...reasonFieldOf(form, 'activar')}
						/>
					</div>
					<div data-span="4" data-align="end">
						<Checkbox
							id="confirmado"
							helpSubject={m.admin_operation_confirm()}
							help={confirmHelp()}
							name="confirmado"
							value="true">{m.admin_operation_confirm()}</Checkbox
						>
					</div>
					<div data-actions>
						<Button type="submit" variant="primary" disabled={!data.activatable}>
							{m.admin_operation_activate()}
						</Button>
					</div>
				</FormGrid>
			</form>
		</Card>
	{/if}

	{#if data.operation.active}
		<Card id="desactivar" title={m.admin_operation_deactivate()}>
			<form method="POST" action="?/desactivar">
				<FormGrid>
					<div data-span="8">
						<TextField
							id="motivo-desactivar"
							help={reasonHelp()}
							name="motivo"
							label={m.admin_operation_reason()}
							required
							maxlength={REASON_MAX_LENGTH}
							{...reasonFieldOf(form, 'desactivar')}
						/>
					</div>
					<div data-span="4" data-align="end">
						<Checkbox
							id="confirmado-desactivar"
							helpSubject={m.admin_operation_confirm_deactivate()}
							help={confirmHelp()}
							name="confirmado"
							value="true">{m.admin_operation_confirm_deactivate()}</Checkbox
						>
					</div>
					<div data-actions>
						<Button type="submit" variant="secondary">{m.admin_operation_deactivate()}</Button>
					</div>
				</FormGrid>
			</form>
		</Card>
	{/if}

	{#if data.operation.mode === 'plantilla'}
		<Card id="plantilla" title={m.admin_operation_template()}>
			<p>{m.admin_operation_template_hint()}</p>
			<form method="POST" action="?/guardarPlantilla">
				<FormGrid>
					<div>
						<Textarea
							id="plantilla-texto"
							help={opHelp.templateHelp()}
							name="plantilla"
							label={m.admin_operation_template_body()}
							rows={16}
							required
							value={templateWritten}
							error={templateError}
						/>
					</div>
					<div>
						<Checkbox
							id="confirmado-plantilla"
							helpSubject={m.admin_operation_confirm_template()}
							help={confirmHelp()}
							name="confirmado"
							value="true">{m.admin_operation_confirm_template()}</Checkbox
						>
					</div>
					<div data-actions>
						<Button type="submit" variant="primary">{m.admin_operation_template_save()}</Button>
					</div>
				</FormGrid>
			</form>
		</Card>
	{/if}

	<Card id="parametros" title={m.admin_operation_settings()}>
		<p>{m.admin_operation_settings_hint()}</p>
		<form method="POST" action="?/guardarOperacion">
			<FormGrid>
				<div data-span="3">
					<TextField
						id="tiempoMs"
						help={opHelp.timeoutHelp()}
						name="tiempoMs"
						label={m.admin_operation_timeout()}
						value={data.operation.timeoutMs.toString()}
						required
					/>
				</div>
				<div data-span="3">
					<TextField
						id="tokensSalida"
						help={opHelp.tokensHelp()}
						name="tokensSalida"
						label={m.admin_operation_max_tokens()}
						value={data.operation.maxOutputTokens?.toString() ?? ''}
					/>
				</div>
				<div data-span="3">
					<TextField
						id="temperaturaMilli"
						help={opHelp.temperatureHelp()}
						name="temperaturaMilli"
						label={m.admin_operation_temperature()}
						value={data.operation.temperatureMilli.toString()}
						required
					/>
				</div>
				<div data-span="3">
					<TextField
						id="costeMaximoMicro"
						help={opHelp.maxCostHelp()}
						name="costeMaximoMicro"
						label={m.admin_operation_max_cost()}
						value={data.operation.maxCostMicro.toString()}
						required
					/>
				</div>
				<div data-span="8">
					<TextField
						id="motivo-operacion"
						help={reasonHelp()}
						name="motivo"
						label={m.admin_operation_reason()}
						required
						maxlength={REASON_MAX_LENGTH}
						{...reasonFieldOf(form, 'operacion')}
					/>
				</div>
				<div data-span="4" data-align="end">
					<Checkbox
						id="confirmado-operacion"
						helpSubject={m.admin_operation_confirm_settings()}
						help={confirmHelp()}
						name="confirmado"
						value="true">{m.admin_operation_confirm_settings()}</Checkbox
					>
				</div>
				<div data-actions>
					<Button type="submit" variant="primary">{m.admin_operation_save_settings()}</Button>
				</div>
			</FormGrid>
		</form>
	</Card>

	{#if data.modelEditable}
		<Card id="modelo" title={m.admin_operation_model_heading()}>
			<form method="POST" action="?/guardarModelo">
				<FormGrid>
					<div data-span="5">
						<TextField
							id="modelo-operacion"
							help={data.operation.kind === 'speech'
								? opHelp.speechModelChangeHelp()
								: opHelp.modelChangeHelp()}
							name="modelo"
							label={m.admin_operation_model()}
							value={modelWritten}
							error={modelError}
							required
						/>
					</div>
					<div data-span="4">
						<TextField
							id="motivo-modelo"
							help={reasonHelp()}
							name="motivo"
							label={m.admin_operation_model_reason()}
							required
							maxlength={REASON_MAX_LENGTH}
							{...reasonFieldOf(form, 'modelo')}
						/>
					</div>
					<div data-span="3" data-align="end">
						<Checkbox
							id="confirmado-modelo"
							helpSubject={m.admin_operation_model_confirm()}
							help={confirmHelp()}
							name="confirmado"
							value="true">{m.admin_operation_model_confirm()}</Checkbox
						>
					</div>
					<div data-actions>
						<Button type="submit" variant="primary">{m.admin_operation_model_save()}</Button>
					</div>
				</FormGrid>
			</form>
		</Card>
	{/if}

	<Card id="margen" title={m.admin_operation_margin_heading()}>
		<form method="POST" action="?/guardarMargen">
			<FormGrid>
				<div data-span="3">
					<TextField
						id="margen-operacion"
						help={opHelp.marginHelp()}
						name="margen"
						label={m.admin_operation_margin()}
						value={data.operation.margin}
					/>
				</div>
				<div data-span="6">
					<TextField
						id="motivo-margen"
						help={reasonHelp()}
						name="motivo"
						label={m.admin_operation_margin_reason()}
						required
						maxlength={REASON_MAX_LENGTH}
						{...reasonFieldOf(form, 'margen')}
					/>
				</div>
				<div data-span="3" data-align="end">
					<Checkbox
						id="confirmado-margen"
						helpSubject={m.admin_operation_margin_confirm()}
						help={confirmHelp()}
						name="confirmado"
						value="true">{m.admin_operation_margin_confirm()}</Checkbox
					>
				</div>
				<div data-actions>
					<Button type="submit" variant="primary">{m.admin_operation_margin_save()}</Button>
				</div>
			</FormGrid>
		</form>
	</Card>

	{#if data.reasoningEfforts}
		<Card id="razonamiento" title={m.admin_operation_reasoning_heading()}>
			<form method="POST" action="?/guardarRazonamiento">
				<FormGrid>
					<div data-span="3">
						<Select
							id="razonamiento-operacion"
							help={opHelp.reasoningHelp()}
							name="razonamiento"
							label={m.admin_operation_reasoning()}
							value={data.operation.reasoningEffort}
							options={[
								{ value: '', label: m.admin_operation_reasoning_default() },
								...data.reasoningEfforts.map((effort) => ({ value: effort, label: effort }))
							]}
						/>
					</div>
					<div data-span="6">
						<TextField
							id="motivo-razonamiento"
							help={reasonHelp()}
							name="motivo"
							label={m.admin_operation_reasoning_reason()}
							required
							maxlength={REASON_MAX_LENGTH}
							{...reasonFieldOf(form, 'razonamiento')}
						/>
					</div>
					<div data-span="3" data-align="end">
						<Checkbox
							id="confirmado-razonamiento"
							helpSubject={m.admin_operation_reasoning_confirm()}
							help={confirmHelp()}
							name="confirmado"
							value="true">{m.admin_operation_reasoning_confirm()}</Checkbox
						>
					</div>
					<div data-actions>
						<Button type="submit" variant="primary">{m.admin_operation_reasoning_save()}</Button>
					</div>
				</FormGrid>
			</form>
		</Card>
	{/if}

	<Card id="traducciones" title={m.admin_translations_title()}>
		<TranslationsForm
			action="?/guardarTraducciones"
			scope="traducciones"
			fields={translationFields}
			values={data.translations}
			{form}
		/>
	</Card>

	{#if data.operation.groupLabel !== null}
		<Card id="grupo" title={`${m.admin_operation_group()}: ${data.operation.groupLabel}`}>
			<p>
				{m.admin_operation_group_hint()}
				<FieldHelp
					id="aplicar-grupo"
					subject={m.admin_operation_group_apply()}
					help={figureHelp.groupApplyHelp()}
				/>
			</p>
			<form method="POST" action="?/previsualizarGrupo">
				<FormGrid>
					<div data-span="3">
						<TextField
							id="tiempoMs-grupo"
							help={opHelp.timeoutHelp()}
							name="tiempoMs"
							label={m.admin_operation_timeout()}
							value={data.operation.timeoutMs.toString()}
							required
						/>
					</div>
					<div data-span="3">
						<TextField
							id="tokensSalida-grupo"
							help={opHelp.tokensHelp()}
							name="tokensSalida"
							label={m.admin_operation_max_tokens()}
							value={data.operation.maxOutputTokens?.toString() ?? ''}
						/>
					</div>
					<div data-span="3">
						<TextField
							id="temperaturaMilli-grupo"
							help={opHelp.temperatureHelp()}
							name="temperaturaMilli"
							label={m.admin_operation_temperature()}
							value={data.operation.temperatureMilli.toString()}
							required
						/>
					</div>
					<div data-span="3">
						<TextField
							id="costeMaximoMicro-grupo"
							help={opHelp.maxCostHelp()}
							name="costeMaximoMicro"
							label={m.admin_operation_max_cost()}
							value={data.operation.maxCostMicro.toString()}
							required
						/>
					</div>
					<div data-span="12">
						<TextField
							id="motivo-grupo"
							help={reasonHelp()}
							name="motivo"
							label={m.admin_operation_reason()}
							required
							maxlength={REASON_MAX_LENGTH}
							{...reasonFieldOf(form, 'grupo')}
						/>
					</div>
					<div data-actions>
						<Button type="submit" variant="secondary">{m.admin_operation_group_preview()}</Button>
					</div>
				</FormGrid>
			</form>

			{#if form?.groupPreview}
				<h3>{m.admin_operation_group_preview_title()}</h3>
				<p>{form.groupPreview.keys.join(', ')}</p>
				<form method="POST" action="?/aplicarAlGrupo">
					<input type="hidden" name="tiempoMs" value={form.groupPreview.settings.timeoutMs} />
					<input
						type="hidden"
						name="tokensSalida"
						value={form.groupPreview.settings.maxOutputTokens ?? ''}
					/>
					<input
						type="hidden"
						name="temperaturaMilli"
						value={form.groupPreview.settings.temperatureMilli}
					/>
					<input
						type="hidden"
						name="costeMaximoMicro"
						value={form.groupPreview.settings.maxCostMicro}
					/><FormGrid>
						<div data-span="8">
							<TextField
								id="motivo-aplicar-grupo"
								help={reasonHelp()}
								name="motivo"
								label={m.admin_operation_reason()}
								required
								maxlength={REASON_MAX_LENGTH}
							/>
						</div>
						<div data-span="4" data-align="end">
							<Checkbox
								id="confirmado-grupo"
								helpSubject={m.admin_operation_confirm_group()}
								help={confirmHelp()}
								name="confirmado"
								value="true">{m.admin_operation_confirm_group()}</Checkbox
							>
						</div>
						<div data-actions>
							<Button type="submit" variant="primary">{m.admin_operation_group_apply()}</Button>
						</div>
					</FormGrid>
				</form>
			{/if}
		</Card>
	{/if}
</div>

<style>
	.stack {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--space-5);
	}

	h3 {
		margin: 0;
		font-size: var(--font-size-md);
	}
</style>
