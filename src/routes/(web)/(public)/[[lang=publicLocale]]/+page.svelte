<script lang="ts">
	// W01 · Landing de la marca (T348; BE-FR-59, FR-100): qué es la Cuenta Mardomingo, las apps activas y los accesos. Estados
	// de 16.6: sin ninguna app activa (vacío legítimo) y app con landing externa (enlace visible, sin redirección).
	import { resolve } from '$app/paths';
	import FeatureTabs from '$lib/components/apps/FeatureTabs.svelte';
	import PanelMockup from '$lib/components/apps/PanelMockup.svelte';
	import LandingHero from '$lib/components/layout/LandingHero.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import Card from '$lib/components/ui/Card.svelte';
	import Faq from '$lib/components/ui/Faq.svelte';
	import FeatureGrid from '$lib/components/ui/FeatureGrid.svelte';
	import * as m from '$lib/paraglide/messages.js';
	import { getLocale } from '$lib/paraglide/runtime.js';
	import { publicLangOf } from '$lib/shared/locale';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
	const lang = publicLangOf(getLocale());

	const tabs = [
		{
			id: 'cuenta',
			label: m.landing_tab_account(),
			title: m.landing_tab_account_title(),
			text: m.landing_tab_account_text()
		},
		{
			id: 'creditos',
			label: m.landing_tab_credits(),
			title: m.landing_tab_credits_title(),
			text: m.landing_tab_credits_text()
		},
		{
			id: 'apps',
			label: m.landing_tab_apps(),
			title: m.landing_tab_apps_title(),
			text: m.landing_tab_apps_text()
		}
	] as const;

	const hood = [
		{ icon: 'user', title: m.landing_hood_1_title(), text: m.landing_hood_1_text() },
		{ icon: 'wallet', title: m.landing_hood_2_title(), text: m.landing_hood_2_text() },
		{ icon: 'receipt', title: m.landing_hood_3_title(), text: m.landing_hood_3_text() },
		{ icon: 'lock', title: m.landing_hood_4_title(), text: m.landing_hood_4_text() },
		{ icon: 'history', title: m.landing_hood_5_title(), text: m.landing_hood_5_text() },
		{ icon: 'support', title: m.landing_hood_6_title(), text: m.landing_hood_6_text() },
		{ icon: 'layers', title: m.landing_hood_7_title(), text: m.landing_hood_7_text() },
		{ icon: 'sparkles', title: m.landing_hood_8_title(), text: m.landing_hood_8_text() }
	] as const;

	const faq = $derived([
		{ question: m.landing_faq_1_q(), answer: m.landing_faq_1_a() },
		{ question: m.landing_faq_2_q(), answer: m.landing_faq_2_a() },
		{ question: m.landing_faq_3_q(), answer: m.landing_faq_3_a() },
		{ question: m.landing_faq_4_q(), answer: m.landing_faq_4_a() },
		{ question: m.landing_faq_5_q(), answer: m.landing_faq_5_a({ email: data.supportEmail }) }
	]);
</script>

<svelte:head>
	<title>{m.layout_home_title()}</title>
</svelte:head>

<LandingHero
	title={m.common_app_name()}
	eyebrow={m.landing_eyebrow()}
	lead={m.home_intro()}
	note={m.landing_hero_note()}
>
	{#snippet actions()}
		<Button href={resolve('/registro')} variant="primary">{m.layout_nav_register()}</Button>
		<Button href={resolve('/login')} variant="secondary">{m.account_sign_in()}</Button>
	{/snippet}
	<PanelMockup />
</LandingHero>

<div class="block">
	<FeatureTabs label={m.landing_tabs_label()} {tabs} />
</div>

<div class="block">
	<FeatureGrid eyebrow={m.landing_hood_eyebrow()} title={m.landing_hood_title()} features={hood} />
</div>

<section class="apps-block block" aria-labelledby="apps-titulo">
	<h2 id="apps-titulo">{m.landing_apps_title()}</h2>
	{#if data.apps.length === 0}
		<p class="empty">{m.landing_apps_empty()}</p>
	{:else}
		<ul class="apps">
			{#each data.apps as app (app.slug)}
				<li>
					<Card>
						<div class="app">
							<div class="app-text">
								<h3 lang={app.nameLang}>{app.name}</h3>
								{#if app.description !== ''}
									<p lang={app.descriptionLang}>{app.description}</p>
								{/if}
							</div>
							{#if app.landing.kind === 'external' && app.landing.url !== null}
								<Button href={app.landing.url}>{m.landing_app_external({ name: app.name })}</Button>
							{:else}
								<Button
									href={resolve('/(web)/(public)/[[lang=publicLocale]]/apps/[slug=appSlug]', {
										lang,
										slug: app.slug
									})}>{m.landing_app_more({ name: app.name })}</Button
								>
							{/if}
						</div>
					</Card>
				</li>
			{/each}
		</ul>
	{/if}
	<p class="prices">
		<a href={resolve('/(web)/(public)/[[lang=publicLocale]]/precios', { lang })}
			>{m.landing_prices_link()}</a
		>
	</p>
</section>

<div class="block">
	<Faq title={m.landing_faq_title()} items={faq} />
</div>

<style>
	.block {
		margin-block-start: var(--space-12);
	}

	.apps-block {
		text-align: center;
	}

	.apps-block h2 {
		margin: 0 0 var(--space-6);
		font-size: var(--font-size-3xl);
		font-weight: var(--font-weight-title);
		letter-spacing: -0.025em;
		line-height: 1.15;
	}

	.empty {
		color: var(--color-text-secondary);
	}

	.apps {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--space-4);
		margin: 0;
		padding: 0;
		list-style: none;
		text-align: left;
	}

	.app {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-4);
	}

	.app-text {
		flex: 1 1 14rem;
		min-width: 0;
	}

	h3 {
		margin: 0;
		font-size: var(--font-size-lg);
	}

	.app-text p {
		margin: var(--space-1) 0 0;
		color: var(--color-text-secondary);
	}

	.prices {
		margin: var(--space-6) 0 0;
	}
</style>
