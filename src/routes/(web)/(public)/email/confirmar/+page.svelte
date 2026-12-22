<script lang="ts">
	import AuthCard from '$lib/components/layout/AuthCard.svelte';
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import Button from '$lib/components/ui/Button.svelte';
	import Notice from '$lib/components/ui/Notice.svelte';
	import * as m from '$lib/paraglide/messages.js';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();
	let busy = $state(false);

	const outcome = $derived(form && 'outcome' in form ? form.outcome : null);
</script>

<svelte:head>
	<title>{m.email_confirm_title()}</title>
</svelte:head>

<AuthCard title={m.email_confirm_title()}>
	{#if outcome !== null}
		<Notice tone="warning">
			<p>
				{#if outcome === 'expired'}
					{m.email_confirm_expired()}
				{:else if outcome === 'taken'}
					{m.email_confirm_taken()}
				{:else}
					{m.email_confirm_invalid()}
				{/if}
			</p>
			<p><a href={resolve('/panel/perfil')}>{m.email_confirm_request_again()}</a></p>
		</Notice>
	{:else if data.token === ''}
		<Notice tone="warning">
			<p>{m.email_confirm_invalid()}</p>
		</Notice>
	{:else}
		<p>{m.email_confirm_intro()}</p>
		<form
			method="POST"
			action="?/confirmar"
			use:enhance={() => {
				busy = true;
				return async ({ update }) => {
					busy = false;
					await update();
				};
			}}
		>
			<input type="hidden" name="token" value={data.token} />
			<Button type="submit" variant="primary" block {busy}>
				{busy ? m.accounts_submit_busy() : m.email_confirm_action()}
			</Button>
		</form>
	{/if}
</AuthCard>
