<script lang="ts">
	import { confirmHelp, reasonHelp } from '$lib/help/admin-common';
	import { settingHelp, settingUnit } from '$lib/help/admin-settings';
	import * as contentHelp from '$lib/help/admin-content';
	import { translationHelp } from '$lib/help/admin-translations';
	// W38 · `/admin/economia`: parámetros económicos globales, tipo de cambio manual y precio orientativo manual (T309; BE-FR-61,
	// BE-FR-73, BE-FR-87). Cada cambio pide motivo y confirmación, y al guardar enlaza con su entrada de auditoría (UX-13). El tipo
	// manual se previsualiza («antes → después») antes de confirmarlo (C-48). Sin JavaScript funciona igual.
	import { ADMIN_FORMAT_TAG } from '$lib/shared/locale';
	import Banner from '$lib/components/ui/Banner.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import Checkbox from '$lib/components/ui/Checkbox.svelte';
	import TextField from '$lib/components/ui/TextField.svelte';
	import { resolve } from '$app/paths';
	import { REASON_MAX_LENGTH, reasonFieldOf } from '$lib/schemas/common/reason';
	import PageHeader from '$lib/components/layout/PageHeader.svelte';
	import Card from '$lib/components/ui/Card.svelte';
	import FormGrid from '$lib/components/ui/FormGrid.svelte';
	import { formatEuros } from '$lib/components/payments/format';
	import SettingRow from '$lib/components/ui/SettingRow.svelte';
	import DataTable from '$lib/components/ui/DataTable.svelte';
	import TranslationsForm from '$lib/components/admin/TranslationsForm.svelte';
	import * as m from '$lib/paraglide/messages.js';
	import { PACK_TRANSLATION_LIMITS } from '$lib/schemas/common/translations';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();
	const errors = $derived<Readonly<Record<string, string>>>(form?.errors ?? {});
	const values = $derived<Readonly<Record<string, string>>>(form?.values ?? {});

	/** La fila de un parámetro se abre si la respuesta es suya: vista previa o fallo de su formulario. */
	const openKey = $derived(
		form?.preview?.key ??
			(form?.scope?.startsWith('guardarParametros:')
				? form.scope.slice('guardarParametros:'.length)
				: '')
	);
	const translationFields = [
		{
			key: 'name',
			label: m.admin_translations_field_name(),
			help: translationHelp(),
			maxlength: PACK_TRANSLATION_LIMITS.name
		}
	];
	const packColumns = [
		{ key: 'name', label: m.admin_economy_pack_name() },
		{ key: 'price', label: m.admin_economy_pack_price(), align: 'end' as const },
		{ key: 'bonus', label: m.admin_economy_pack_bonus(), align: 'end' as const },
		{ key: 'active', label: m.admin_economy_pack_active() }
	];
	const packRows = $derived(
		data.packs.map((pack) => [
			pack.name,
			formatEuros(pack.priceEurCents, ADMIN_FORMAT_TAG),
			`${String(pack.bonusPpm / 10000)} %`,
			pack.active ? m.admin_economy_yes() : m.admin_economy_no()
		])
	);
</script>

<svelte:head>
	<title>{m.admin_economy_title()}</title>
</svelte:head>

<PageHeader title={m.admin_economy_title()} description={m.admin_economy_intro()} />

{#if data.saved !== null}
	<p role="status">
		{m.admin_notice_saved()}
		<a href="{resolve('/admin/auditoria')}/{encodeURIComponent(data.saved)}"
			>{m.admin_notice_audit_link()}</a
		>
	</p>
{/if}

{#if form?.formError}
	<Banner level="critical">{m.admin_economy_error()}</Banner>
{/if}

<Card id="parametros" title={m.admin_economy_parameters()}>
	<div>
		{#each data.settings as setting (setting.key)}
			<SettingRow name={setting.key} value={setting.value} open={openKey === setting.key}>
				<p>{setting.explanation}</p>
				<p class="hint">
					{m.admin_economy_default_label()}: {setting.defaultValue} · {m.admin_economy_scope_global()}
				</p>
				<form method="POST" action="?/guardarParametros">
					<input type="hidden" name="clave" value={setting.key} />
					<FormGrid>
						<div data-span="4">
							<TextField
								id={`valor-${setting.key}`}
								help={settingHelp(setting.key, setting.defaultValue)}
								hint={settingUnit(setting.key)}
								name="valor"
								label={m.setting_row_new_value()}
								value={setting.value}
								required
							/>
						</div>
						<div data-span="8">
							<TextField
								id={`motivo-${setting.key}`}
								help={reasonHelp()}
								name="motivo"
								label={m.admin_economy_reason()}
								required
								maxlength={REASON_MAX_LENGTH}
								{...reasonFieldOf(form, `guardarParametros:${setting.key}`)}
							/>
						</div>
						<div data-span="12">
							<Checkbox
								id={`confirmado-${setting.key}`}
								helpSubject={m.admin_economy_confirm()}
								help={confirmHelp()}
								name="confirmado"
								value="true">{m.admin_economy_confirm()}</Checkbox
							>
						</div>
						<div data-actions>
							<Button type="submit" formaction="?/previsualizarParametros" variant="secondary"
								>{m.admin_economy_preview()}</Button
							>
							<Button type="submit" variant="primary">{m.admin_economy_save()}</Button>
						</div>
					</FormGrid>
				</form>

				{#if form?.preview && form.preview.key === setting.key}
					<section class="preview" aria-labelledby="vista-previa">
						<h3 id="vista-previa">{m.admin_economy_preview_title()}</h3>
						{#if form.preview.valid}
							<p>
								{form.preview.key}: {form.preview.before ?? ''} → {form.preview.after ?? ''} ({m.admin_economy_scope_global()})
							</p>
							<form method="POST" action="?/guardarParametros">
								<input type="hidden" name="clave" value={form.preview.key} />
								<input type="hidden" name="valor" value={form.preview.after ?? ''} />
								<FormGrid>
									<div data-span="8">
										<TextField
											id="motivo-vista-previa"
											help={reasonHelp()}
											name="motivo"
											label={m.admin_economy_reason()}
											required
											maxlength={REASON_MAX_LENGTH}
										/>
									</div>
									<div data-span="4" data-align="end">
										<Checkbox
											id="confirmado-vista-previa"
											helpSubject={m.admin_economy_confirm()}
											help={confirmHelp()}
											name="confirmado"
											value="true">{m.admin_economy_confirm()}</Checkbox
										>
									</div>
									<div data-actions>
										<Button type="submit" variant="primary">{m.admin_economy_save()}</Button>
									</div>
								</FormGrid>
							</form>
						{:else}
							<Banner level="critical">{m.admin_economy_preview_invalid()}</Banner>
						{/if}
					</section>
				{/if}
			</SettingRow>
		{/each}
	</div>
</Card>

<Card id="paquetes" title={m.admin_economy_packs()}>
	<p>{m.admin_economy_packs_hint()}</p>
	<DataTable caption={m.admin_economy_packs()} hideCaption columns={packColumns} rows={packRows} />
	{#each data.packs as pack (pack.id)}
		<details open={form?.scope === `traducciones:${pack.id}`}>
			<summary>{m.admin_translations_title()}: {pack.name}</summary>
			<TranslationsForm
				action="?/guardarTraducciones"
				scope={`traducciones:${pack.id}`}
				fields={translationFields}
				values={data.packTranslations[pack.id] ?? {}}
				hidden={{ paqueteId: pack.id }}
				{form}
			/>
		</details>
	{/each}
</Card>

<div class="pair">
	<Card id="tipo-cambio" title={m.admin_economy_fx()}>
		<p>
			{m.admin_economy_fx_current()}: {data.fx.usdEurPpm} ppm · {data.fx.source}
		</p>
		<form method="POST" action="?/previsualizarTipoCambioManual">
			<FormGrid>
				<div data-span="4">
					<TextField
						id="usdEurPpm"
						help={contentHelp.fxPpmHelp()}
						name="usdEurPpm"
						inputmode="numeric"
						autocomplete="off"
						width="medium"
						label={m.admin_economy_fx_ppm()}
						hint={m.admin_economy_fx_hint()}
						value={values.usdEurPpm ?? ''}
						error={errors.usdEurPpm === 'fx_out_of_range' ? m.admin_economy_fx_out_of_range() : ''}
						required
					/>
				</div>
				<div data-span="8">
					<TextField
						id="motivo-fx"
						help={reasonHelp()}
						name="motivo"
						label={m.admin_economy_reason()}
						required
						maxlength={REASON_MAX_LENGTH}
						{...reasonFieldOf(form, 'tipoCambioManual')}
					/>
				</div>
				<div data-actions>
					<Button type="submit" variant="secondary">{m.admin_economy_preview()}</Button>
				</div>
			</FormGrid>
		</form>
		{#if form?.fxPreview}
			<section aria-labelledby="vista-previa-fx">
				<h3 id="vista-previa-fx">{m.admin_economy_fx_preview_title()}</h3>
				<p>
					{m.admin_economy_fx_preview_change({
						beforePpm: String(form.fxPreview.beforePpm),
						beforeEur: form.fxPreview.beforeEur,
						afterPpm: String(form.fxPreview.afterPpm),
						afterEur: form.fxPreview.afterEur
					})}
				</p>
				<form method="POST" action="?/fijarTipoCambioManual">
					<input type="hidden" name="usdEurPpm" value={form.fxPreview.afterPpm} /><FormGrid>
						<div data-span="7">
							<TextField
								id="motivo-fx-confirmar"
								help={reasonHelp()}
								name="motivo"
								label={m.admin_economy_reason()}
								value={form.fxPreview.reason}
								required
								maxlength={REASON_MAX_LENGTH}
							/>
						</div>
						<div data-span="5" data-align="end">
							<Checkbox
								id="confirmado-fx"
								helpSubject={m.admin_economy_confirm()}
								help={confirmHelp()}
								name="confirmado"
								value="true">{m.admin_economy_confirm()}</Checkbox
							>
						</div>
						<div data-actions>
							<Button type="submit" variant="primary">{m.admin_economy_fx_set()}</Button>
						</div>
					</FormGrid>
				</form>
			</section>
		{/if}
		<form method="POST" action="?/quitarTipoCambioManual">
			<FormGrid>
				<div data-span="8">
					<TextField
						id="motivo-quitar-fx"
						help={reasonHelp()}
						name="motivo"
						label={m.admin_economy_reason()}
						required
						maxlength={REASON_MAX_LENGTH}
						{...reasonFieldOf(form, 'quitarTipoCambioManual')}
					/>
				</div>
				<div data-span="4" data-align="end">
					<Checkbox
						id="confirmado-quitar-fx"
						helpSubject={m.admin_economy_confirm()}
						help={confirmHelp()}
						name="confirmado"
						value="true">{m.admin_economy_confirm()}</Checkbox
					>
				</div>
				<div data-actions>
					<Button type="submit" variant="secondary">{m.admin_economy_fx_clear()}</Button>
				</div>
			</FormGrid>
		</form>
	</Card>

	<Card id="precio-manual" title={m.admin_economy_price()}>
		<form method="POST" action="?/guardarPrecioOrientativo">
			<FormGrid>
				<div data-span="4">
					<TextField
						id="operacion"
						help={contentHelp.priceOperationHelp()}
						name="operacion"
						label={m.admin_economy_operation()}
						value={form?.scope === 'guardarPrecioOrientativo' ? (values.operacion ?? '') : ''}
						required
					/>
				</div>
				<div data-span="4">
					<TextField
						id="microUsd"
						help={contentHelp.priceMicroHelp()}
						name="microUsd"
						inputmode="numeric"
						autocomplete="off"
						width="medium"
						label={m.admin_economy_micro_usd()}
						hint={m.admin_economy_micro_usd_hint()}
						value={form?.scope === 'guardarPrecioOrientativo' ? (values.microUsd ?? '') : ''}
					/>
				</div>
				<div data-span="12">
					<TextField
						id="motivo-precio"
						help={reasonHelp()}
						name="motivo"
						label={m.admin_economy_reason()}
						required
						maxlength={REASON_MAX_LENGTH}
						{...reasonFieldOf(form, 'guardarPrecioOrientativo')}
					/>
				</div>
				<div data-span="12">
					<Checkbox
						id="confirmado-precio"
						helpSubject={m.admin_economy_confirm()}
						help={confirmHelp()}
						name="confirmado"
						value="true">{m.admin_economy_confirm()}</Checkbox
					>
				</div>
				<div data-actions>
					<Button type="submit" variant="primary">{m.admin_economy_price_save()}</Button>
				</div>
			</FormGrid>
		</form>
	</Card>
</div>

<style>
	.pair {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 26rem), 1fr));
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

	summary {
		display: flex;
		align-items: center;
		min-height: 44px;
		cursor: pointer;
	}

	.hint {
		font-size: var(--font-size-sm);
		color: var(--text-muted);
	}
</style>
