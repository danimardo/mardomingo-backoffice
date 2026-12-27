<script lang="ts">
	import { reasonHelp } from '$lib/help/admin-common';
	import * as userHelp from '$lib/help/admin-users';
	// `/admin/usuarios/invitar` (spec 009): datos, revisión con avisos y envío. Sin JavaScript funciona igual.
	import { ADMIN_FORMAT_TAG, isLocale, LOCALE_NAMES } from '$lib/shared/locale';
	import { resolve } from '$app/paths';
	import PageHeader from '$lib/components/layout/PageHeader.svelte';
	import Banner from '$lib/components/ui/Banner.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import Card from '$lib/components/ui/Card.svelte';
	import Checkbox from '$lib/components/ui/Checkbox.svelte';
	import DetailList from '$lib/components/ui/DetailList.svelte';
	import FormGrid from '$lib/components/ui/FormGrid.svelte';
	import OptionGroup from '$lib/components/ui/OptionGroup.svelte';
	import Select from '$lib/components/ui/Select.svelte';
	import Textarea from '$lib/components/ui/Textarea.svelte';
	import TextField from '$lib/components/ui/TextField.svelte';
	import { invitationFieldError } from '$lib/components/admin/invitation-labels';
	import { formatCredits } from '$lib/format/credits';
	import { formatEuros } from '$lib/components/payments/format';
	import { REASON_MAX_LENGTH } from '$lib/schemas/common/reason';
	import * as m from '$lib/paraglide/messages.js';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	const values = $derived<Readonly<Record<string, string>>>(
		form && 'values' in form
			? { ...form.values }
			: { caducidad: 'dias', dias: String(data.defaultDays) }
	);
	const errors = $derived<Readonly<Record<string, string>>>(
		form && 'errors' in form ? form.errors : {}
	);
	const preview = $derived(form && 'preview' in form ? form.preview : null);
	const conflict = $derived(form && 'conflict' in form ? form.conflict : null);
	const formError = $derived(form && 'formError' in form ? form.formError : null);
</script>

<svelte:head>
	<title>{m.admin_invitations_new_title()}</title>
</svelte:head>

<PageHeader title={m.admin_invitations_new_title()} description={m.admin_invitations_new_intro()}>
	{#snippet actions()}
		<Button href={resolve('/admin/usuarios/invitaciones')} variant="ghost"
			>{m.admin_invitations_title()}</Button
		>
	{/snippet}
</PageHeader>

{#if formError}
	<Banner level="critical">{m.admin_invitations_error()}</Banner>
{/if}

{#if conflict?.status === 'account_exists'}
	<Banner level="warning">
		{m.admin_invitations_account_exists()}
		<a href={resolve(`/admin/usuarios/${conflict.userId}`)}>{m.admin_invitations_open_account()}</a>
	</Banner>
{:else if conflict?.status === 'pending_exists'}
	<Banner level="warning">
		{m.admin_invitations_pending_exists()}
		<a href={resolve(`/admin/usuarios/invitaciones/${conflict.id}`)}
			>{m.admin_invitations_open_invitation()}</a
		>
	</Banner>
{/if}

{#if preview}
	<Card id="revision" title={m.admin_invitations_review_title()}>
		{#if preview.disposable}
			<Banner level="warning">{m.admin_invitations_warn_disposable()}</Banner>
		{/if}
		{#if preview.sharedNormalized}
			<Banner level="warning">{m.admin_invitations_warn_shared()}</Banner>
		{/if}
		<DetailList
			items={[
				{ label: m.admin_invitations_email(), value: preview.email },
				{
					label: m.admin_invitations_credits(),
					value: formatCredits(preview.credits * 1_000_000, ADMIN_FORMAT_TAG)
				},
				...(preview.eurCents !== null
					? [
							{
								label: m.panel_balance_eur(),
								value: formatEuros(preview.eurCents, ADMIN_FORMAT_TAG)
							}
						]
					: []),
				{
					label: m.admin_invitations_expiry(),
					value:
						preview.expiryDays === null
							? m.admin_invitations_no_expiry()
							: m.admin_invitations_expiry_days({ days: String(preview.expiryDays) })
				},
				{
					label: m.admin_invitations_no_daily_cap(),
					value: preview.noDailyCap ? m.admin_invitations_yes() : m.admin_invitations_no()
				},
				...(data.locales.length > 0 && isLocale(preview.locale)
					? [{ label: m.admin_invitations_language(), value: LOCALE_NAMES[preview.locale] }]
					: []),
				{ label: m.admin_invitations_message(), value: preview.message ?? '—' },
				{ label: m.admin_invitations_reason(), value: preview.reason }
			]}
		/>
		<form method="POST" action="?/enviar">
			{#each Object.entries(values) as [name, value] (name)}
				<input type="hidden" {name} {value} />
			{/each}
			<input type="hidden" name="clave" value={data.formKey} />
			<input type="hidden" name="confirmado" value="true" />
			<Button type="submit" variant="primary">{m.admin_invitations_send()}</Button>
		</form>
	</Card>
{/if}

<Card>
	<form method="POST" action="?/revisar" novalidate>
		<FormGrid>
			<div data-span="6">
				<TextField
					id="correo"
					help={userHelp.inviteEmailHelp()}
					name="correo"
					type="email"
					autocomplete="off"
					value={values.correo ?? ''}
					label={m.admin_invitations_email()}
					error={invitationFieldError(errors.correo)}
					required
				/>
			</div>
			<div data-span="6">
				<TextField
					id="creditos"
					help={userHelp.inviteCreditsHelp()}
					name="creditos"
					inputmode="numeric"
					autocomplete="off"
					width="medium"
					value={values.creditos ?? ''}
					label={m.admin_invitations_credits()}
					hint={m.admin_invitations_credits_hint()}
					error={invitationFieldError(errors.creditos)}
					required
				/>
			</div>
			<div data-span="12">
				<OptionGroup
					name="caducidad"
					help={userHelp.inviteExpiryHelp()}
					legend={m.admin_invitations_expiry()}
					value={values.caducidad ?? 'dias'}
					options={[
						{ value: 'dias', label: m.admin_invitations_expiry_in_days() },
						{ value: 'sin', label: m.admin_invitations_no_expiry() }
					]}
				/>
			</div>
			<div data-span="6">
				<TextField
					id="dias"
					help={userHelp.inviteDaysHelp()}
					name="dias"
					inputmode="numeric"
					autocomplete="off"
					width="short"
					value={values.dias ?? ''}
					label={m.admin_invitations_days()}
					hint={m.admin_invitations_days_hint()}
					error={invitationFieldError(errors.dias)}
				/>
			</div>
			{#if data.locales.length > 0}
				<div data-span="6">
					<Select
						id="idioma"
						help={userHelp.inviteLanguageHelp()}
						name="idioma"
						label={m.admin_invitations_language()}
						value={values.idioma ?? 'es'}
						options={data.locales.map((locale) => ({ value: locale, label: LOCALE_NAMES[locale] }))}
						error={invitationFieldError(errors.idioma)}
					/>
				</div>
			{/if}
			<div data-span="12">
				<Textarea
					id="mensaje"
					help={userHelp.inviteMessageHelp()}
					name="mensaje"
					rows={4}
					value={values.mensaje ?? ''}
					label={m.admin_invitations_message()}
					hint={m.admin_invitations_message_hint()}
					error={invitationFieldError(errors.mensaje)}
					maxlength={500}
				/>
			</div>
			<div data-span="9">
				<TextField
					id="motivo"
					help={reasonHelp()}
					name="motivo"
					value={values.motivo ?? ''}
					label={m.admin_invitations_reason()}
					hint={m.admin_invitations_reason_hint()}
					error={invitationFieldError(errors.motivo)}
					maxlength={REASON_MAX_LENGTH}
					required
				/>
			</div>
			<div data-span="3" data-align="end">
				<Checkbox
					id="sinTope"
					helpSubject={m.admin_invitations_no_daily_cap()}
					help={userHelp.inviteNoCapHelp()}
					name="sinTope"
					value="true"
					checked={values.sinTope === 'true'}>{m.admin_invitations_no_daily_cap()}</Checkbox
				>
			</div>
			<div data-actions>
				<Button type="submit" variant={preview ? 'secondary' : 'primary'}
					>{m.admin_invitations_review()}</Button
				>
			</div>
		</FormGrid>
	</form>
</Card>
