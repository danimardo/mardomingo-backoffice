<script lang="ts">
	import * as accountHelp from '$lib/help/accounts';
	// `/invitacion` (spec 009): elegir contraseña y aceptar los textos legales. Funciona sin JavaScript; no lleva captcha.
	import { enhance } from '$app/forms';
	import AuthCard from '$lib/components/layout/AuthCard.svelte';
	import { formStateOf } from '$lib/components/accounts/form-state';
	import { singleSubmit } from '$lib/components/accounts/submit';
	import Button from '$lib/components/ui/Button.svelte';
	import Checkbox from '$lib/components/ui/Checkbox.svelte';
	import ErrorSummary from '$lib/components/ui/ErrorSummary.svelte';
	import Notice from '$lib/components/ui/Notice.svelte';
	import PasswordField from '$lib/components/ui/PasswordField.svelte';
	import { creditsPluralCount, formatCredits } from '$lib/format/credits';
	import * as m from '$lib/paraglide/messages.js';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();
	const formState = $derived(formStateOf(form));
	const query = $derived(`&token=${encodeURIComponent(data.token)}`);

	let busy = $state(false);
	const submit = singleSubmit((value) => {
		busy = value;
	});

	const versionOf = (kind: string): string =>
		data.view === 'form' ? (data.legal.find((item) => item.kind === kind)?.version ?? '') : '';
	const LABELS: Readonly<Record<string, () => string>> = {
		terms: m.legal_terms_title,
		privacy: m.legal_privacy_title,
		aup: m.legal_aup_title
	};
</script>

<svelte:head>
	<title>{m.accounts_invite_title()}</title>
</svelte:head>

<AuthCard title={m.accounts_invite_title()}>
	{#if data.view === 'session'}
		<Notice tone="warning">
			<p>{m.accounts_invite_session_open()}</p>
		</Notice>
		<form method="POST" action="?/salir{query}">
			<Button type="submit" variant="primary" block>{m.accounts_invite_logout()}</Button>
		</form>
	{:else if data.view === 'rate_limited'}
		<Notice tone="danger">
			<p>{m.errors_rate_limited()}</p>
		</Notice>
	{:else if data.view === 'invalid'}
		<Notice tone="warning">
			<h2>{m.accounts_invite_invalid_title()}</h2>
			<p>{m.accounts_invite_invalid_body({ email: data.supportEmail })}</p>
		</Notice>
	{:else}
		<p>{m.accounts_invite_intro()}</p>
		<p><strong>{data.offer.email}</strong></p>
		{#if data.offer.amountMicro > 0}
			<p>
				{m.accounts_invite_gift({
					count: creditsPluralCount(data.offer.amountMicro),
					credits: formatCredits(data.offer.amountMicro, data.formatTag)
				})}
				{data.offer.expiryDays === null
					? m.accounts_invite_gift_no_expiry()
					: m.accounts_invite_gift_expiry({ days: String(data.offer.expiryDays) })}
			</p>
		{/if}
		<p>{m.accounts_invite_existing()}</p>

		<ErrorSummary errors={formState.errors} formError={formState.formError} />

		<form method="POST" action="?/aceptar{query}" use:enhance={submit} novalidate>
			<input type="hidden" name="versionTerms" value={versionOf('terms')} />
			<input type="hidden" name="versionPrivacy" value={versionOf('privacy')} />
			<input type="hidden" name="versionAup" value={versionOf('aup')} />

			<PasswordField
				id="password"
				help={accountHelp.passwordNewHelp()}
				name="password"
				label={m.accounts_password_label()}
				autocomplete="new-password"
				hint={m.accounts_password_rule({
					min: String(data.passwordRule.min),
					max: String(data.passwordRule.max)
				})}
				error={formState.errors.password ?? ''}
			/>
			<PasswordField
				id="passwordConfirm"
				help={accountHelp.passwordConfirmHelp()}
				name="passwordConfirm"
				label={m.accounts_password_confirm_label()}
				autocomplete="new-password"
				error={formState.errors.passwordConfirm ?? ''}
			/>

			<fieldset>
				<legend>{m.accounts_legal_legend()}</legend>
				<Checkbox
					id="acceptTerms"
					helpSubject={m.legal_terms_title()}
					help={accountHelp.termsHelp()}
					name="acceptTerms"
					checked={formState.values.acceptTerms === true}
					error={formState.errors.acceptTerms ?? ''}
				>
					{m.accounts_accept_terms({ version: versionOf('terms') })}
				</Checkbox>
				<Checkbox
					id="acceptPrivacy"
					helpSubject={m.legal_privacy_title()}
					help={accountHelp.privacyHelp()}
					name="acceptPrivacy"
					checked={formState.values.acceptPrivacy === true}
					error={formState.errors.acceptPrivacy ?? ''}
				>
					{m.accounts_accept_privacy({ version: versionOf('privacy') })}
				</Checkbox>
				<Checkbox
					id="acceptAup"
					helpSubject={m.legal_aup_title()}
					help={accountHelp.aupHelp()}
					name="acceptAup"
					checked={formState.values.acceptAup === true}
					error={formState.errors.acceptAup ?? ''}
				>
					{m.accounts_accept_aup({ version: versionOf('aup') })}
				</Checkbox>
				<Checkbox
					id="ageDeclaration"
					helpSubject={m.help_subject_age()}
					help={accountHelp.ageHelp()}
					name="ageDeclaration"
					checked={formState.values.ageDeclaration === true}
					error={formState.errors.ageDeclaration ?? ''}
				>
					{m.accounts_age_declaration({ age: String(data.minAge) })}
				</Checkbox>
				<p>{m.legal_register_read()}</p>
				<ul>
					{#each data.legal as item (item.kind)}
						<li>
							<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- la ruta llega ya resuelta desde el servidor -->
							<a href={item.url} target="_blank" rel="noopener"
								>{m.legal_register_new_tab({ label: LABELS[item.kind]?.() ?? item.kind })}</a
							>
						</li>
					{/each}
				</ul>
			</fieldset>

			<Button type="submit" variant="primary" block {busy}>
				{busy ? m.accounts_submit_busy() : m.accounts_invite_submit()}
			</Button>
		</form>
	{/if}
</AuthCard>
