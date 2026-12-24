<script lang="ts">
	// W02 · Landing de una app (T349; BE-FR-59, FR-101, UX-16): qué hace, cómo empezar, descarga o acceso y «Crear cuenta» con la
	// app de origen. Estados de 16.6: app desactivada, descarga no disponible y app con landing externa (enlace visible, sin
	// redirección automática). En un instalador sin firmar se explican en texto los pasos de SmartScreen. La captura autoalojada
	// (`static/images/smartscreen-secretario.webp`, UX-16) queda pendiente: hay que hacerla en un Windows real.
	import { resolve } from '$app/paths';
	import PageHeader from '$lib/components/layout/PageHeader.svelte';
	import Banner from '$lib/components/ui/Banner.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import Card from '$lib/components/ui/Card.svelte';
	import StepList from '$lib/components/ui/StepList.svelte';
	import * as m from '$lib/paraglide/messages.js';
	import { getLocale } from '$lib/paraglide/runtime.js';
	import { publicLangOf } from '$lib/shared/locale';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
	const lang = publicLangOf(getLocale());

	// La acción principal va en la cabecera: la descarga, o el acceso si la app no tiene instalador.
	const download = $derived(
		!data.disabled && data.app.download?.available === true ? data.app.download.url : null
	);
	const access = $derived(!data.disabled ? (data.app.access?.url ?? null) : null);

	const startSteps = $derived([
		{ title: m.app_page_step_account() },
		...(data.app.download !== null
			? [{ title: m.app_page_step_download({ name: data.app.name }) }]
			: data.app.access !== null
				? [{ title: m.app_page_step_access({ name: data.app.name }) }]
				: []),
		{ title: m.app_page_step_login() }
	]);
</script>

<svelte:head>
	<title>{data.app.name}</title>
</svelte:head>

{#snippet headerActions()}
	{#if download !== null}
		<Button href={download} variant="primary">{m.app_page_download({ name: data.app.name })}</Button
		>
	{/if}
	{#if access !== null}
		<Button href={access} variant={download === null ? 'primary' : 'secondary'}
			>{m.app_page_access({ name: data.app.name })}</Button
		>
	{/if}
{/snippet}

<div class="app-page">
	<PageHeader
		title={data.app.name}
		description={data.app.description}
		titleLang={data.app.nameLang}
		descriptionLang={data.app.descriptionLang}
		actions={download !== null || access !== null ? headerActions : undefined}
	/>

	{#if data.disabled}
		<Banner level="warning">{m.app_page_disabled({ name: data.app.name })}</Banner>
	{:else}
		{#if data.app.download !== null && download === null}
			<Banner level="info">{m.app_page_download_unavailable()}</Banner>
		{/if}

		<div class="cards">
			<Card title={m.app_page_start_title()} id="empezar-titulo">
				<StepList steps={startSteps} plain />
				{#if data.registerHref !== null}
					<p><Button href={data.registerHref}>{m.layout_nav_register()}</Button></p>
				{/if}
			</Card>

			{#if data.app.smartScreenHelp}
				<Card title={m.app_page_smartscreen_title()} id="smartscreen-titulo">
					<p>{m.app_page_smartscreen_intro()}</p>
					<StepList
						steps={[
							{ title: m.app_page_smartscreen_step_more() },
							{ title: m.app_page_smartscreen_step_run() }
						]}
						plain
					/>
				</Card>
			{/if}
		</div>

		{#if data.app.externalLanding !== null}
			<p>
				<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- landing externa configurada por el administrador -->
				<a href={data.app.externalLanding} rel="noopener">{m.app_page_external()}</a>
			</p>
		{/if}
	{/if}

	<p class="foot">
		{m.landing_support({ email: data.supportEmail })}
		<a href={resolve('/(web)/(public)/[[lang=publicLocale]]', { lang })}>{m.app_page_back()}</a>
	</p>
</div>

<style>
	.app-page {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--space-5);
	}

	.app-page :global(.page-header) {
		margin: 0;
	}

	.cards {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-start;
		gap: var(--space-5);
	}

	.cards > :global(*) {
		flex: 1 1 20rem;
	}

	p {
		margin: 0;
	}

	.foot {
		font-size: var(--font-size-sm);
	}
</style>
