<script lang="ts">
	import * as cardHelp from '$lib/help/panel-cards';
	import { resolve } from '$app/paths';
	import Button from '$lib/components/ui/Button.svelte';
	import Card from '$lib/components/ui/Card.svelte';
	import StepList from '$lib/components/ui/StepList.svelte';
	import Notice from '$lib/components/ui/Notice.svelte';
	import { creditsPluralCount, formatCredits } from '$lib/format/credits';
	import * as m from '$lib/paraglide/messages.js';
	import PageHeader from '$lib/components/layout/PageHeader.svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	/** Día de caducidad en Madrid, con el texto de las fechas de la interfaz. */
	const expiresText = $derived(
		data.welcome.expiresOn === null
			? ''
			: new Date(`${data.welcome.expiresOn}T12:00:00Z`).toLocaleDateString(data.formatTag, {
					day: 'numeric',
					month: 'long',
					year: 'numeric',
					timeZone: 'Europe/Madrid'
				})
	);
</script>

<svelte:head>
	<title>{m.accounts_welcome_title()}</title>
</svelte:head>

<div class="welcome">
	<PageHeader title={m.accounts_welcome_title()} />
	<Card
		help={cardHelp.welcomeCardHelp()}
		helpId="bienvenida"
		helpSubject={m.accounts_welcome_title()}
	>
		<Notice tone="success">
			<p>{m.accounts_welcome_intro({ email: data.email })}</p>
		</Notice>
		{#if data.welcome.status === 'granted'}
			<p>
				{m.accounts_welcome_credits_granted({
					count: creditsPluralCount(data.welcome.grantedMicro),
					amount: formatCredits(data.welcome.grantedMicro, data.formatTag),
					date: expiresText
				})}
			</p>
		{:else}
			<p>{m.accounts_welcome_credits_not_granted()}</p>
		{/if}
		<h2>{m.accounts_welcome_next_title()}</h2>
		<StepList
			steps={[
				{
					title: data.nextSteps.customText || m.accounts_welcome_next_generic(),
					lang: data.nextSteps.customTextLang
				}
			]}
		/>
		<p><Button href={resolve('/panel')} variant="primary">{m.panel_title()}</Button></p>
	</Card>
</div>

<style>
	.welcome {
		max-inline-size: 34rem;
		margin-inline: auto;
	}

	h2 {
		margin: 0;
		font-size: var(--font-size-lg);
	}
</style>
