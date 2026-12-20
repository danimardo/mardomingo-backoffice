<script lang="ts">
	// W41 · `/admin/apps/[slug]/operaciones/[key]`: ficha de una operación de IA y su activación (T311; BE-FR-77). La comprobación
	// del modelo viene del catálogo guardado. Sin JavaScript funciona igual.
	import Banner from '$lib/components/ui/Banner.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import Checkbox from '$lib/components/ui/Checkbox.svelte';
	import Textarea from '$lib/components/ui/Textarea.svelte';
	import TextField from '$lib/components/ui/TextField.svelte';
	import { formStateOf } from '$lib/components/accounts/form-state';
	import { resolve } from '$app/paths';
	import { REASON_MAX_LENGTH, reasonFieldOf } from '$lib/schemas/common/reason';
	import * as m from '$lib/paraglide/messages.js';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();
	// Tras un fallo de la plantilla se vuelve a pintar lo escrito (también sin JavaScript) y el error se enlaza al campo.
	const state = $derived(formStateOf(form));
	const templateWritten = $derived(String(state.values.plantilla ?? ''));
	const templateError = $derived(state.errors.plantilla ? m.validation_invalid() : '');
</script>

<svelte:head>
	<title>{m.admin_operation_title()}</title>
</svelte:head>

<h1>{m.admin_operation_title()}: {data.operation.key}</h1>
<p>
	{data.app.name} · {data.operation.kind} · {data.operation.model ?? m.admin_operation_no_model()}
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
	<Banner level="critical">{m.admin_operation_error()}</Banner>
{/if}

<section aria-labelledby="estado">
	<h2 id="estado">{m.admin_operation_status()}</h2>
	<p>{data.operation.active ? m.admin_operation_active() : m.admin_operation_inactive()}</p>
	{#if data.rejection}
		<Banner level="warning">{m.admin_operation_rejection()}: {data.rejection}</Banner>
	{/if}
</section>

{#if !data.operation.active}
	<section aria-labelledby="activar">
		<h2 id="activar">{m.admin_operation_activate()}</h2>
		<form method="POST" action="?/activar">
			<TextField
				id="motivo"
				name="motivo"
				label={m.admin_operation_reason()}
				required
				maxlength={REASON_MAX_LENGTH}
				{...reasonFieldOf(form, 'activar')}
			/>
			<Checkbox id="confirmado" name="confirmado" value="true"
				>{m.admin_operation_confirm()}</Checkbox
			>
			<p>
				<Button type="submit" variant="primary" disabled={!data.activatable}>
					{m.admin_operation_activate()}
				</Button>
			</p>
		</form>
	</section>
{/if}

{#if data.operation.active}
	<section aria-labelledby="desactivar">
		<h2 id="desactivar">{m.admin_operation_deactivate()}</h2>
		<form method="POST" action="?/desactivar">
			<TextField
				id="motivo-desactivar"
				name="motivo"
				label={m.admin_operation_reason()}
				required
				maxlength={REASON_MAX_LENGTH}
				{...reasonFieldOf(form, 'desactivar')}
			/>
			<Checkbox id="confirmado-desactivar" name="confirmado" value="true"
				>{m.admin_operation_confirm_deactivate()}</Checkbox
			>
			<p><Button type="submit" variant="secondary">{m.admin_operation_deactivate()}</Button></p>
		</form>
	</section>
{/if}

{#if data.operation.mode === 'plantilla'}
	<section aria-labelledby="plantilla">
		<h2 id="plantilla">{m.admin_operation_template()}</h2>
		<p>{m.admin_operation_template_hint()}</p>
		<form method="POST" action="?/guardarPlantilla">
			<Textarea
				id="plantilla-texto"
				name="plantilla"
				label={m.admin_operation_template_body()}
				rows={16}
				required
				value={templateWritten}
				error={templateError}
			/>
			<Checkbox id="confirmado-plantilla" name="confirmado" value="true"
				>{m.admin_operation_confirm_template()}</Checkbox
			>
			<p><Button type="submit" variant="primary">{m.admin_operation_template_save()}</Button></p>
		</form>
	</section>
{/if}

<section aria-labelledby="parametros">
	<h2 id="parametros">{m.admin_operation_settings()}</h2>
	<p>{m.admin_operation_settings_hint()}</p>
	<form method="POST" action="?/guardarOperacion">
		<TextField
			id="tiempoMs"
			name="tiempoMs"
			label={m.admin_operation_timeout()}
			value={data.operation.timeoutMs.toString()}
			required
		/>
		<TextField
			id="tokensSalida"
			name="tokensSalida"
			label={m.admin_operation_max_tokens()}
			value={data.operation.maxOutputTokens?.toString() ?? ''}
		/>
		<TextField
			id="temperaturaMilli"
			name="temperaturaMilli"
			label={m.admin_operation_temperature()}
			value={data.operation.temperatureMilli.toString()}
			required
		/>
		<TextField
			id="costeMaximoMicro"
			name="costeMaximoMicro"
			label={m.admin_operation_max_cost()}
			value={data.operation.maxCostMicro.toString()}
			required
		/>
		<TextField
			id="motivo-operacion"
			name="motivo"
			label={m.admin_operation_reason()}
			required
			maxlength={REASON_MAX_LENGTH}
			{...reasonFieldOf(form, 'operacion')}
		/>
		<Checkbox id="confirmado-operacion" name="confirmado" value="true"
			>{m.admin_operation_confirm_settings()}</Checkbox
		>
		<p><Button type="submit" variant="primary">{m.admin_operation_save_settings()}</Button></p>
	</form>
</section>

{#if data.operation.groupLabel !== null}
	<section aria-labelledby="grupo">
		<h2 id="grupo">{m.admin_operation_group()}: {data.operation.groupLabel}</h2>
		<p>{m.admin_operation_group_hint()}</p>
		<form method="POST" action="?/previsualizarGrupo">
			<TextField
				id="tiempoMs-grupo"
				name="tiempoMs"
				label={m.admin_operation_timeout()}
				value={data.operation.timeoutMs.toString()}
				required
			/>
			<TextField
				id="tokensSalida-grupo"
				name="tokensSalida"
				label={m.admin_operation_max_tokens()}
				value={data.operation.maxOutputTokens?.toString() ?? ''}
			/>
			<TextField
				id="temperaturaMilli-grupo"
				name="temperaturaMilli"
				label={m.admin_operation_temperature()}
				value={data.operation.temperatureMilli.toString()}
				required
			/>
			<TextField
				id="costeMaximoMicro-grupo"
				name="costeMaximoMicro"
				label={m.admin_operation_max_cost()}
				value={data.operation.maxCostMicro.toString()}
				required
			/>
			<TextField
				id="motivo-grupo"
				name="motivo"
				label={m.admin_operation_reason()}
				required
				maxlength={REASON_MAX_LENGTH}
				{...reasonFieldOf(form, 'grupo')}
			/>
			<p><Button type="submit" variant="secondary">{m.admin_operation_group_preview()}</Button></p>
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
				/>
				<TextField
					id="motivo-aplicar-grupo"
					name="motivo"
					label={m.admin_operation_reason()}
					required
					maxlength={REASON_MAX_LENGTH}
				/>
				<Checkbox id="confirmado-grupo" name="confirmado" value="true"
					>{m.admin_operation_confirm_group()}</Checkbox
				>
				<p><Button type="submit" variant="primary">{m.admin_operation_group_apply()}</Button></p>
			</form>
		{/if}
	</section>
{/if}
