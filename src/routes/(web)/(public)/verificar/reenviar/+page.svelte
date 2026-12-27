<script lang="ts">
	import * as accountHelp from '$lib/help/accounts';
	import AuthCard from '$lib/components/layout/AuthCard.svelte';
	import { enhance } from '$app/forms';
	import Button from '$lib/components/ui/Button.svelte';
	import ErrorSummary from '$lib/components/ui/ErrorSummary.svelte';
	import Notice from '$lib/components/ui/Notice.svelte';
	import TextField from '$lib/components/ui/TextField.svelte';
	import { formStateOf } from '$lib/components/accounts/form-state';
	import * as m from '$lib/paraglide/messages.js';
	import type { ActionData } from './$types';

	let { form }: { form: ActionData } = $props();
	const formState = $derived(formStateOf(form));
	const errors = $derived(formState.errors);
	const formError = $derived(formState.formError);
	const sent = $derived(formState.success);
	let busy = $state(false);
</script>

<svelte:head>
	<title>{m.accounts_resend_title()}</title>
</svelte:head>

<AuthCard title={m.accounts_resend_title()}>
	{#if sent}
		<Notice tone="success">
			<p>{m.accounts_resend_sent()}</p>
		</Notice>
	{:else}
		<p>{m.accounts_resend_intro()}</p>
		<ErrorSummary {errors} {formError} />
		<form
			method="POST"
			action="?/reenviar"
			use:enhance={() => {
				busy = true;
				return async ({ update }) => {
					busy = false;
					await update({ reset: false });
				};
			}}
		>
			<TextField
				id="email"
				help={accountHelp.emailHelp()}
				name="email"
				type="email"
				label={m.accounts_email_label()}
				autocomplete="email"
				value={typeof formState.values.email === 'string' ? formState.values.email : ''}
				required
				error={errors.email ?? ''}
			/>
			<Button type="submit" variant="primary" block {busy}
				>{busy ? m.accounts_submit_busy() : m.accounts_resend_action()}</Button
			>
		</form>
	{/if}
</AuthCard>
