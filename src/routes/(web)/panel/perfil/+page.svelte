<script lang="ts">
	import * as cardHelp from '$lib/help/panel-cards';
	import * as panelHelp from '$lib/help/panel';
	import * as actionHelp from '$lib/help/account-actions';
	import * as payHelp from '$lib/help/payments';
	import { PASSWORD_MAX, PASSWORD_MIN } from '$lib/schemas/accounts/register';
	// W27 · `/panel/perfil`: email de la cuenta y cambio de contraseña con la actual (T266). Sin JavaScript funciona igual.
	import { resolve } from '$app/paths';
	import PhotoCropper from '$lib/components/accounts/PhotoCropper.svelte';
	import Avatar from '$lib/components/ui/Avatar.svelte';
	import Checkbox from '$lib/components/ui/Checkbox.svelte';
	import { photoRemoveHelp } from '$lib/help/photo';
	import * as m from '$lib/paraglide/messages.js';
	import PageHeader from '$lib/components/layout/PageHeader.svelte';
	import Banner from '$lib/components/ui/Banner.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import Card from '$lib/components/ui/Card.svelte';
	import FormGrid from '$lib/components/ui/FormGrid.svelte';
	import Select from '$lib/components/ui/Select.svelte';
	import UnsavedChangesGuard from '$lib/components/ui/UnsavedChangesGuard.svelte';
	import TextField from '$lib/components/ui/TextField.svelte';
	import PasswordField from '$lib/components/ui/PasswordField.svelte';
	import { LOCALE_NAMES } from '$lib/shared/locale';
	import { formStateOf } from '$lib/components/accounts/form-state';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();
	const errors = $derived<Readonly<Record<string, string>>>(form?.errors ?? {});
	// Error de negocio de las acciones de credenciales (p. ej. demasiados intentos, C-24), con su texto del catálogo.
	const formError = $derived(formStateOf(form).formError);
	const billingErrorText = $derived(billingMessageOf(form?.billingError ?? null));
	const thresholdText = $derived(
		data.threshold === null ? '' : String(data.threshold / 1_000_000).replace('.', ',')
	);

	const PHOTO_ERRORS: Readonly<Record<string, () => string>> = {
		missing: m.profile_photo_error_missing,
		type: m.profile_photo_error_type,
		size: m.profile_photo_error_size,
		dimensions: m.profile_photo_error_dimensions,
		damaged: m.profile_photo_error_damaged,
		rate: m.profile_photo_error_rate
	};
	const photoError = $derived(PHOTO_ERRORS[form?.photoError ?? '']?.() ?? '');

	function billingMessageOf(key: string | null) {
		switch (key) {
			case 'invoicing_kind_invalid':
				return m.invoicing_kind_invalid();
			case 'invoicing_legal_name_required':
				return m.invoicing_legal_name_required();
			case 'invoicing_tax_id_invalid':
				return m.invoicing_tax_id_invalid();
			case 'invoicing_address_required':
				return m.invoicing_address_required();
			case 'invoicing_postal_code_required':
				return m.invoicing_postal_code_required();
			case 'invoicing_city_required':
				return m.invoicing_city_required();
			case 'invoicing_country_invalid':
				return m.invoicing_country_invalid();
			default:
				return key === null ? '' : m.profile_billing_error();
		}
	}
</script>

<svelte:head>
	<title>{m.profile_title()}</title>
</svelte:head>

<PageHeader title={m.profile_title()} />

{#if data.passwordChanged}
	<Banner level="info">{m.profile_password_changed()}</Banner>
{/if}
{#if data.emailChanged}
	<Banner level="info">{m.profile_email_changed()}</Banner>
{/if}
{#if data.emailSent}
	<Banner level="info">{m.profile_email_sent()}</Banner>
{/if}
{#if data.exportFailed}
	<Banner level="critical">{m.profile_export_failed()}</Banner>
{/if}
{#if data.saved === 'photo_saved'}
	<Banner level="info">{m.profile_photo_saved()}</Banner>
{/if}
{#if data.saved === 'photo_removed'}
	<Banner level="info">{m.profile_photo_removed()}</Banner>
{/if}
{#if data.saved === 'threshold_saved'}
	<Banner level="info">{m.profile_threshold_saved()}</Banner>
{/if}
{#if data.saved === 'locale_saved'}
	<Banner level="info">{m.profile_language_saved()}</Banner>
{/if}
{#if data.saved === 'billing_saved'}
	<Banner level="info">{m.profile_billing_saved()}</Banner>
{/if}
{#if formError !== ''}
	<Banner level="critical">{formError}</Banner>
{/if}

<nav class="shortcuts" aria-label={m.profile_shortcuts_label()}>
	<a href="#perfil-foto">{m.profile_photo_heading()}</a>
	<a href="#perfil-cambio-email">{m.profile_email_label()}</a>
	{#if data.accountLocales.length > 0}
		<a href="#perfil-idioma">{m.profile_language_heading()}</a>
	{/if}
	<a href="#perfil-datos-fiscales">{m.profile_billing_heading()}</a>
	<a href="#perfil-aviso-saldo">{m.profile_alert_heading()}</a>
	<a href="#perfil-contrasena">{m.profile_password_heading()}</a>
	<a href="#perfil-exportar">{m.profile_export_heading()}</a>
	<a href="#perfil-borrar">{m.profile_delete_heading()}</a>
</nav>

<UnsavedChangesGuard />

<div class="columns">
	<div class="column">
		<Card id="perfil-foto" title={m.profile_photo_heading()} help={cardHelp.profilePhotoCardHelp()}>
			{#if data.photoRemovedByAdmin}
				<Banner level="warning">{m.profile_photo_removed_by_admin()}</Banner>
			{/if}
			<div class="photo">
				<Avatar
					size="large"
					initials={data.avatar.initials}
					src={data.avatar.version === null
						? null
						: `${resolve('/panel/perfil/foto')}?v=${String(data.avatar.version)}`}
					alt={data.avatar.version === null
						? m.profile_photo_initials({ initials: data.avatar.initials })
						: m.profile_photo_alt()}
				/>
				<p>{m.profile_photo_intro()}</p>
			</div>
			<form class="photo-form" method="POST" action="?/subirFoto" enctype="multipart/form-data">
				<PhotoCropper error={photoError} />
				<noscript><p>{m.profile_photo_nojs()}</p></noscript>
				<div><Button type="submit" variant="primary">{m.profile_photo_submit()}</Button></div>
			</form>
			{#if data.avatar.version !== null}
				<form class="photo-form photo-remove" method="POST" action="?/quitarFoto">
					<Checkbox
						id="perfil-foto-quitar"
						name="confirmado"
						value="true"
						helpSubject={m.profile_photo_remove_confirm()}
						help={photoRemoveHelp()}
						error={form?.photoError === 'confirm' ? m.profile_photo_remove_required() : ''}
						>{m.profile_photo_remove_confirm()}</Checkbox
					>
					<div><Button type="submit" variant="secondary">{m.profile_photo_remove()}</Button></div>
				</form>
			{/if}
		</Card>
		<Card
			id="perfil-cambio-email"
			title={m.profile_email_change_heading()}
			help={cardHelp.profileEmailCardHelp()}
		>
			<TextField
				id="perfil-email"
				help={panelHelp.accountEmailHelp()}
				name="email"
				label={m.profile_email_label()}
				value={data.email}
				autocomplete="email"
				hint={m.profile_email_hint()}
				disabled
			/>
			<p>{m.profile_email_change_intro()}</p>
			<form method="POST" action="?/cambiarEmail">
				<FormGrid>
					<div>
						<TextField
							id="perfil-nuevo-email"
							help={actionHelp.newEmailHelp()}
							name="newEmail"
							label={m.profile_new_email()}
							autocomplete="email"
							error={errors.newEmail ?? ''}
						/>
					</div>
					<div>
						<PasswordField
							id="perfil-email-contrasena"
							help={actionHelp.currentPasswordHelp()}
							name="currentPassword"
							label={m.profile_email_change_password()}
							autocomplete="current-password"
							error={errors.currentPassword ?? ''}
						/>
					</div>
					<div>
						<Button type="submit" variant="primary">{m.profile_email_change_submit()}</Button>
					</div>
				</FormGrid>
			</form>
		</Card>
		{#if data.accountLocales.length > 0}
			<Card
				id="perfil-idioma"
				title={m.profile_language_heading()}
				help={cardHelp.profileLanguageCardHelp()}
			>
				<form method="POST" action="?/guardarIdioma">
					<FormGrid>
						<div data-span="6">
							<Select
								id="perfil-idioma-valor"
								help={panelHelp.localeHelp()}
								name="locale"
								label={m.profile_language_label()}
								value={data.accountLocale}
								options={data.accountLocales.map((locale) => ({
									value: locale,
									label: LOCALE_NAMES[locale]
								}))}
								error={errors.locale ?? ''}
							/>
						</div>
						<div>
							<Button type="submit" variant="secondary">{m.profile_language_submit()}</Button>
						</div>
					</FormGrid>
				</form>
			</Card>
		{/if}
		<Card
			id="perfil-aviso-saldo"
			title={m.profile_alert_heading()}
			help={cardHelp.profileAlertCardHelp()}
		>
			<form method="POST" action="?/guardarAvisoSaldo">
				<FormGrid>
					<div data-span="6">
						<TextField
							id="perfil-umbral"
							help={panelHelp.thresholdHelp()}
							name="threshold"
							label={m.profile_alert_label()}
							value={thresholdText}
							hint={m.profile_alert_hint()}
							error={errors.threshold ?? ''}
						/>
					</div>
					<div><Button type="submit" variant="secondary">{m.profile_alert_submit()}</Button></div>
				</FormGrid>
			</form>
		</Card>
		<Card
			id="perfil-contrasena"
			title={m.profile_password_heading()}
			help={cardHelp.profilePasswordCardHelp()}
		>
			<form method="POST" action="?/cambiarContrasena">
				<FormGrid>
					<PasswordField
						id="perfil-actual"
						help={actionHelp.currentPasswordHelp()}
						name="currentPassword"
						label={m.profile_current_password()}
						autocomplete="current-password"
						error={errors.currentPassword ?? ''}
					/>
					<div>
						<PasswordField
							id="perfil-nueva"
							hint={m.accounts_password_rule({
								min: String(PASSWORD_MIN),
								max: String(PASSWORD_MAX)
							})}
							help={actionHelp.changedPasswordHelp()}
							name="newPassword"
							label={m.profile_new_password()}
							autocomplete="new-password"
							error={errors.newPassword ?? ''}
						/>
					</div>
					<div>
						<PasswordField
							id="perfil-repite"
							help={actionHelp.repeatPasswordHelp()}
							name="confirmation"
							label={m.profile_repeat_password()}
							autocomplete="new-password"
							error={errors.confirmation ?? ''}
						/>
					</div>
					<div><Button type="submit" variant="primary">{m.profile_password_submit()}</Button></div>
				</FormGrid>
			</form>
		</Card>
	</div>
	<div class="column">
		<Card
			id="perfil-datos-fiscales"
			title={m.profile_billing_heading()}
			help={cardHelp.profileBillingCardHelp()}
		>
			<p>{m.profile_billing_intro()}</p>
			{#if billingErrorText !== ''}
				<Banner level="critical">{billingErrorText}</Banner>
			{/if}
			<form method="POST" action="?/guardarDatosFiscales">
				<FormGrid>
					<div data-span="6">
						<Select
							id="fiscal-tipo"
							help={payHelp.billingKindHelp()}
							name="kind"
							label={m.profile_billing_kind()}
							value={(form?.billingValues?.kind ?? data.billing.kind) === 'business'
								? 'business'
								: 'individual'}
							options={[
								{ value: 'individual', label: m.profile_billing_individual() },
								{ value: 'business', label: m.profile_billing_business() }
							]}
						/>
					</div>
					<TextField
						id="fiscal-nombre"
						help={payHelp.billingNameHelp()}
						name="legalName"
						autocomplete="name"
						label={m.profile_billing_legal_name()}
						value={form?.billingValues?.legalName ?? data.billing.legalName ?? ''}
					/>
					<div data-span="6">
						<TextField
							id="fiscal-nif"
							hint={m.help_tax_id_example()}
							help={payHelp.taxIdHelp()}
							name="taxId"
							width="medium"
							label={m.profile_billing_tax_id()}
							value={form?.billingValues?.taxId ?? data.billing.taxId ?? ''}
						/>
					</div>
					<TextField
						id="fiscal-direccion"
						help={payHelp.addressHelp()}
						name="address"
						autocomplete="street-address"
						label={m.profile_billing_address()}
						value={form?.billingValues?.address ?? data.billing.address ?? ''}
					/>
					<div data-span="3">
						<TextField
							id="fiscal-cp"
							help={payHelp.postalCodeHelp()}
							name="postalCode"
							autocomplete="postal-code"
							width="short"
							label={m.profile_billing_postal_code()}
							value={form?.billingValues?.postalCode ?? data.billing.postalCode ?? ''}
						/>
					</div>
					<div data-span="6">
						<TextField
							id="fiscal-ciudad"
							help={payHelp.cityHelp()}
							name="city"
							autocomplete="address-level2"
							width="medium"
							label={m.profile_billing_city()}
							value={form?.billingValues?.city ?? data.billing.city ?? ''}
						/>
					</div>
					<div data-span="3">
						<TextField
							id="fiscal-pais"
							hint={m.help_country_example()}
							help={payHelp.countryHelp()}
							name="country"
							autocomplete="country"
							width="short"
							label={m.profile_billing_country()}
							value={form?.billingValues?.country ?? data.billing.country ?? 'ES'}
						/>
					</div>
					<div><Button type="submit" variant="primary">{m.profile_billing_submit()}</Button></div>
				</FormGrid>
			</form>
		</Card>
		<Card
			id="perfil-exportar"
			title={m.profile_export_heading()}
			help={cardHelp.profileExportCardHelp()}
		>
			<p>{m.profile_export_intro()}</p>
			<p>
				<!-- Descarga de un fichero: se pide con un enlace normal y el servidor responde con `attachment`. -->
				<Button href={resolve('/panel/perfil/exportar')} download variant="secondary"
					>{m.profile_export_link()}</Button
				>
			</p>
		</Card>
		<Card
			id="perfil-borrar"
			title={m.profile_delete_heading()}
			help={cardHelp.profileDeleteCardHelp()}
			tone="danger"
		>
			<p>{m.profile_delete_intro()}</p>
			<p>
				<Button href={resolve('/panel/perfil/borrar')} variant="ghost"
					>{m.profile_delete_link()}</Button
				>
			</p>
		</Card>
	</div>
</div>

<style>
	.shortcuts {
		display: flex;
		gap: var(--space-2);
		margin-block-end: var(--space-5);
		padding-block: var(--space-1);
		flex-wrap: wrap;
	}

	.shortcuts a {
		display: inline-flex;
		flex: none;
		align-items: center;
		min-block-size: 44px;
		padding-inline: var(--space-4);
		border: 1px solid var(--border-default);
		border-radius: var(--radius-pill);
		color: var(--text-interactive);
	}

	/* En móvil los atajos van en una fila que se desplaza. */
	@media (max-width: 43.75rem) {
		.shortcuts {
			flex-wrap: nowrap;
			overflow-x: auto;
		}
	}

	.photo {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--space-4);
	}

	/* En una tarjeta estrecha el texto baja bajo la foto en lugar de quedar en una columna de pocas palabras. */
	.photo p {
		flex: 1 1 12rem;
		margin: 0;
		min-width: 0;
	}

	.photo-form {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--space-4);
	}

	.photo-remove {
		padding-block-start: var(--space-4);
		border-block-start: 1px solid var(--border-subtle);
	}

	.columns {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-5);
		align-items: flex-start;
	}

	.column {
		display: grid;
		flex: 1 1 22rem;
		gap: var(--space-5);
		min-width: 0;
	}
</style>
