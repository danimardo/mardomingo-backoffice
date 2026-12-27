<script lang="ts">
	import * as figureHelp from '$lib/help/admin-figures';
	import { confirmHelp, reasonHelp } from '$lib/help/admin-common';
	import { settingHelp, settingUnit } from '$lib/help/admin-settings';
	import * as contentHelp from '$lib/help/admin-content';
	// W44 · `/admin/protecciones`: límites de protección y freno de coste diario (T313; BE-FR-43, BE-FR-46). Cada cambio pide confirmación
	// y motivo. Sin JavaScript funciona igual.
	import { resolve } from '$app/paths';
	import Banner from '$lib/components/ui/Banner.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import Checkbox from '$lib/components/ui/Checkbox.svelte';
	import TextField from '$lib/components/ui/TextField.svelte';
	import { REASON_MAX_LENGTH, reasonFieldOf } from '$lib/schemas/common/reason';
	import PageHeader from '$lib/components/layout/PageHeader.svelte';
	import Card from '$lib/components/ui/Card.svelte';
	import FormGrid from '$lib/components/ui/FormGrid.svelte';
	import SettingRow from '$lib/components/ui/SettingRow.svelte';
	import Chip from '$lib/components/ui/Chip.svelte';
	import * as m from '$lib/paraglide/messages.js';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	/** La fila de un límite se abre si la respuesta es suya: vista previa o fallo de su formulario. */
	const openKey = $derived(
		form?.preview?.key ??
			(form?.scope?.startsWith('guardarLimites:') ? form.scope.slice('guardarLimites:'.length) : '')
	);
</script>

<svelte:head>
	<title>{m.admin_protections_title()}</title>
</svelte:head>

<PageHeader title={m.admin_protections_title()} description={m.admin_protections_intro()} />

{#if data.saved !== null}
	<p role="status">
		{m.admin_notice_saved()}
		<a href="{resolve('/admin/auditoria')}/{encodeURIComponent(data.saved)}"
			>{m.admin_notice_audit_link()}</a
		>
	</p>
{/if}

{#if form?.formError}
	<Banner level="critical">{m.admin_protections_error()}</Banner>
{/if}

{#if form?.conflicts && form.conflicts.length > 0}
	<Banner level="critical">{m.admin_protections_conflicts()}</Banner>
	<ul>
		{#each form.conflicts as conflict (`${conflict.appId}-${conflict.key}`)}
			<li>
				{m.admin_protections_conflict_item({
					app: conflict.appName,
					clave: conflict.key,
					sobrescritura: String(conflict.override),
					nuevo: String(conflict.global)
				})}
			</li>
		{/each}
	</ul>
{/if}

<div class="pair">
	<Card id="freno" title={m.admin_protections_brake_heading()} help={figureHelp.brakeHelp()}>
		<p>
			<Chip tone={data.brake.active ? 'warn' : 'ok'}
				>{data.brake.active
					? m.admin_protections_chip_active()
					: m.admin_protections_chip_inactive()}</Chip
			>
		</p>
		<p>
			{data.brake.active
				? m.admin_protections_brake_active()
				: m.admin_protections_brake_inactive()}
		</p>
		{#if data.brake.active}
			<form method="POST" action="?/liberarFreno">
				<FormGrid>
					<div data-span="12">
						<TextField
							id="motivo-freno"
							help={reasonHelp()}
							name="motivo"
							label={m.admin_protections_reason()}
							required
							maxlength={REASON_MAX_LENGTH}
							{...reasonFieldOf(form, 'liberarFreno')}
						/>
					</div>
					<div data-span="12">
						<Checkbox
							id="confirmado-freno"
							helpSubject={m.admin_protections_confirm()}
							help={confirmHelp()}
							name="confirmado"
							value="true">{m.admin_protections_confirm()}</Checkbox
						>
					</div>
					<div data-actions>
						<Button type="submit" variant="primary">{m.admin_protections_release()}</Button>
					</div>
				</FormGrid>
			</form>
		{/if}
	</Card>

	<Card id="mistral" title={m.admin_protections_mistral_heading()}>
		<p>{m.admin_protections_mistral_intro()}</p>
		<form method="POST" action="?/fijarAlertaMistral">
			<FormGrid>
				<div data-span="12">
					<Checkbox
						id="error-mistral"
						helpSubject={m.admin_protections_mistral_error()}
						help={contentHelp.mistralErrorHelp()}
						name="error"
						value="true">{m.admin_protections_mistral_error()}</Checkbox
					>
				</div>
				<div data-span="12">
					<TextField
						id="motivo-mistral"
						help={reasonHelp()}
						name="motivo"
						label={m.admin_protections_reason()}
						required
						maxlength={REASON_MAX_LENGTH}
						{...reasonFieldOf(form, 'fijarAlertaMistral')}
					/>
				</div>
				<div data-span="12">
					<Checkbox
						id="confirmado-mistral"
						helpSubject={m.admin_protections_confirm()}
						help={confirmHelp()}
						name="confirmado"
						value="true">{m.admin_protections_confirm()}</Checkbox
					>
				</div>
				<div data-actions>
					<Button type="submit" variant="secondary">{m.admin_protections_mistral_save()}</Button>
				</div>
			</FormGrid>
		</form>
	</Card>
</div>

<Card id="limites" title={m.admin_protections_limits_heading()}>
	<p>{m.admin_economy_scope_global()}</p>
	<div>
		{#each data.limits as limit (limit.key)}
			<SettingRow name={limit.key} value={limit.value} open={openKey === limit.key}>
				<form method="POST" action="?/guardarLimites">
					<input type="hidden" name="clave" value={limit.key} />
					<FormGrid>
						<div data-span="4">
							<TextField
								id={`valor-${limit.key}`}
								help={settingHelp(limit.key, limit.defaultValue)}
								hint={settingUnit(limit.key)}
								name="valor"
								label={m.setting_row_new_value()}
							/>
						</div>
						<div data-span="8">
							<TextField
								id={`motivo-${limit.key}`}
								help={reasonHelp()}
								name="motivo"
								label={m.admin_protections_reason()}
								maxlength={REASON_MAX_LENGTH}
								{...reasonFieldOf(form, `guardarLimites:${limit.key}`)}
							/>
						</div>
						<div data-span="12">
							<Checkbox
								id={`confirmado-${limit.key}`}
								helpSubject={m.admin_protections_confirm()}
								help={confirmHelp()}
								name="confirmado"
								value="true">{m.admin_protections_confirm()}</Checkbox
							>
						</div>
						<div data-actions>
							<Button type="submit" formaction="?/previsualizarLimites" variant="secondary"
								>{m.admin_protections_preview()}</Button
							>
							<Button type="submit" variant="primary">{m.admin_protections_save()}</Button>
						</div>
					</FormGrid>
				</form>

				{#if form?.preview && form.preview.key === limit.key}
					<section class="preview" aria-labelledby="vista-previa-limite">
						<h3 id="vista-previa-limite">{m.admin_protections_preview_title()}</h3>
						{#if form.preview.valid}
							<p>
								{form.preview.key}: {form.preview.before ?? ''} → {form.preview.after ?? ''} ({m.admin_economy_scope_global()})
							</p>
							<form method="POST" action="?/guardarLimites">
								<input type="hidden" name="clave" value={form.preview.key} />
								<input type="hidden" name="valor" value={form.preview.after ?? ''} />
								<FormGrid>
									<div data-span="8">
										<TextField
											id="motivo-vista-previa"
											help={reasonHelp()}
											name="motivo"
											label={m.admin_protections_reason()}
											required
											maxlength={REASON_MAX_LENGTH}
										/>
									</div>
									<div data-span="4" data-align="end">
										<Checkbox
											id="confirmado-vista-previa"
											helpSubject={m.admin_protections_confirm()}
											help={confirmHelp()}
											name="confirmado"
											value="true">{m.admin_protections_confirm()}</Checkbox
										>
									</div>
									<div data-actions>
										<Button type="submit" variant="primary">{m.admin_protections_save()}</Button>
									</div>
								</FormGrid>
							</form>
						{:else}
							<Banner level="critical">{m.admin_protections_error()}</Banner>
						{/if}
					</section>
				{/if}
			</SettingRow>
		{/each}
	</div>
</Card>

<style>
	.pair {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 20rem), 1fr));
		gap: var(--space-5);
		align-items: start;
	}

	.preview {
		display: grid;
		gap: var(--space-3);
		padding: var(--space-4);
		border: 1px solid var(--border-accent-strong);
		border-radius: var(--radius-lg);
	}

	h3,
	p {
		margin: 0;
	}

	h3 {
		font-size: var(--font-size-md);
	}
</style>
