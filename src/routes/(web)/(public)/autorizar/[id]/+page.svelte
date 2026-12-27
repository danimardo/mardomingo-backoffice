<script lang="ts">
	import * as accountHelp from '$lib/help/accounts';
	// Confirmación de la autorización de una app de escritorio (spec 003; OA-FR-05, OA-FR-06, OA-FR-10, OA-FR-15). Superficie opaca
	// (AuthCard) con una sola acción primaria. Los formularios son normales, sin `use:enhance`: la respuesta de «Permitir» y de
	// «Cancelar» es una página intermedia con el enlace de retorno (ADR 0013). El nombre del equipo lo dice la app: se muestra
	// escapado (Svelte lo hace) y marcado como no verificado.
	import AuthCard from '$lib/components/layout/AuthCard.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import Checkbox from '$lib/components/ui/Checkbox.svelte';
	import Notice from '$lib/components/ui/Notice.svelte';
	import * as m from '$lib/paraglide/messages.js';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	const LABELS: Readonly<Record<string, () => string>> = {
		terms: m.legal_terms_title,
		privacy: m.legal_privacy_title,
		aup: m.legal_aup_title
	};

	const formError = $derived(form !== null && 'formError' in form ? form.formError : '');
	const handoff = $derived(form !== null && 'handoff' in form ? form.handoff : null);
	const errorText = $derived(
		formError === 'TERMS_ACCEPTANCE_REQUIRED'
			? m.oauth_error_terms()
			: formError === 'not_verified'
				? m.oauth_error_not_verified()
				: formError === 'blocked'
					? m.oauth_error_blocked()
					: formError === 'app_disabled' || formError === 'flow_disabled'
						? m.oauth_error_app()
						: ''
	);
	const gone = $derived(data.state === 'gone' || formError === 'GONE');
</script>

<svelte:head>
	{#if handoff !== null}
		<title>{m.oauth_handoff_title()}</title>
		<meta http-equiv="refresh" content={`0;url=${handoff.href}`} />
	{:else if gone}
		<title>{m.oauth_gone_title()}</title>
	{:else if data.state === 'ready'}
		<title>{m.oauth_consent_title({ app: data.appName })}</title>
	{/if}
</svelte:head>

{#if handoff !== null}
	<AuthCard title={m.oauth_handoff_title()}>
		<Notice tone="info">
			<p>
				{handoff.denied
					? m.oauth_handoff_denied({ app: handoff.appName })
					: m.oauth_handoff_allowed({ app: handoff.appName })}
			</p>
		</Notice>
		<p>
			<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- retorno a la app por el bucle local (127.0.0.1), fuera de este sitio -->
			<a href={handoff.href} data-testid="oauth-return"
				>{m.oauth_handoff_link({ app: handoff.appName })}</a
			>
		</p>
		<p>{m.oauth_handoff_close()}</p>
	</AuthCard>
{:else if gone}
	<AuthCard title={m.oauth_gone_title()}>
		<Notice tone="warning"><p>{m.oauth_gone_text()}</p></Notice>
	</AuthCard>
{:else if data.state === 'ready'}
	<AuthCard title={m.oauth_consent_title({ app: data.appName })}>
		{#if errorText !== ''}
			<Notice tone="danger"><p>{errorText}</p></Notice>
		{/if}
		<p>{m.oauth_consent_intro({ app: data.appName, email: data.email })}</p>
		{#if data.deviceName !== null}
			<p>{m.oauth_consent_device({ device: data.deviceName })}</p>
		{/if}
		<p>{m.oauth_consent_grants({ app: data.appName })}</p>
		<ul class="grants">
			<li>{m.oauth_consent_grant_ai()}</li>
			<li>{m.oauth_consent_grant_sync()}</li>
			<li>{m.oauth_consent_grant_profile()}</li>
		</ul>
		<p>{m.oauth_consent_not_you()}</p>

		<form method="POST" action="?/permitir">
			{#if data.pending.length > 0}
				<fieldset>
					<legend>{m.oauth_terms_intro()}</legend>
					<ul class="docs">
						{#each data.pending as item (item.kind)}
							<li>
								<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- la ruta llega ya resuelta desde el servidor -->
								<a href={item.url} target="_blank" rel="noopener"
									>{m.legal_register_new_tab({ label: LABELS[item.kind]?.() ?? item.kind })}</a
								>
							</li>
						{/each}
					</ul>
					<Checkbox
						id="acceptTerms"
						helpSubject={m.help_subject_documents()}
						help={accountHelp.documentsHelp()}
						name="acceptTerms"
						required
						error={formError === 'TERMS_ACCEPTANCE_REQUIRED' ? m.oauth_error_terms() : ''}
					>
						{m.oauth_terms_accept()}
					</Checkbox>
				</fieldset>
			{/if}
			<Button type="submit" variant="primary" block>{m.oauth_allow()}</Button>
		</form>
		<form method="POST" action="?/cancelar">
			<Button type="submit" variant="secondary" block>{m.oauth_cancel()}</Button>
		</form>
	</AuthCard>
{/if}

<style>
	.grants,
	.docs {
		margin-block: var(--space-2);
		padding-inline-start: var(--space-5);
		list-style: disc;
	}
</style>
