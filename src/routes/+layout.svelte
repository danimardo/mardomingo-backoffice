<script lang="ts">
	import '../app.css';
	import { untrack, type Snippet } from 'svelte';
	import { browser } from '$app/environment';
	import { page } from '$app/state';
	import AlternateLinks from '$lib/components/layout/AlternateLinks.svelte';
	import AppBackground from '$lib/components/layout/AppBackground.svelte';
	import SiteFooter from '$lib/components/layout/SiteFooter.svelte';
	import SiteHeader from '$lib/components/layout/SiteHeader.svelte';
	import SkipLink from '$lib/components/layout/SkipLink.svelte';
	import { mainWidthOf } from '$lib/components/layout/main-width';
	import { AppearanceState, applyToRoot, provideAppearance } from '$lib/design-system/theme.svelte';
	import { setClientLogLevel } from '$lib/logging/client';
	import * as m from '$lib/paraglide/messages.js';
	import { baseLocale, toLocale } from '$lib/paraglide/runtime.js';
	import {
		alternateLinksOf,
		LOCALE_NAMES,
		publicLangOf,
		unprefixedPathOf
	} from '$lib/shared/locale';
	import type { LayoutData } from './$types';

	let { data, children }: { data: LayoutData; children: Snippet } = $props();

	// La instancia nace con la apariencia y el nivel del servidor; después los sigue `data` (efecto de abajo).
	const appearance = new AppearanceState(untrack(() => data.appearance));
	provideAppearance(appearance);
	setClientLogLevel(untrack(() => data.clientLogLevel));

	// El navegador toma el idioma de `<html lang>` (hooks.client): se actualiza antes de volver a pintar con `{#key}`.
	const locale = $derived.by(() => {
		if (browser) document.documentElement.lang = data.locale;
		return data.locale;
	});
	// El título queda fuera del `{#key}`: nombra su idioma para recalcularse con él.
	const homeTitle = $derived(m.layout_home_title({}, { locale: toLocale(locale) ?? baseLocale }));

	// Ruta sin el prefijo de idioma, y si es una de las páginas que tienen versiones por idioma.
	const path = $derived(unprefixedPathOf(page.url.pathname, page.params.lang));
	const hasVersions = $derived(
		page.status === 200 && page.route.id?.includes('[[lang=publicLocale]]') === true
	);

	const lang = $derived(publicLangOf(data.locale));

	// Tras un envío de los controles, SvelteKit trae la apariencia nueva en `data`: se adopta sin recargar.
	$effect(() => {
		appearance.update(data.appearance);
	});

	$effect(() => {
		applyToRoot(document.documentElement, { theme: appearance.theme });
	});
</script>

<svelte:head>
	<!-- Poppins propia: solo se precargan los pesos de la portada (400 cuerpo y 600 subtítulos). crossorigin es obligatorio
	     para fuentes aunque sean del mismo origen; la CSP (font-src 'self') ya lo permite. -->
	<link
		rel="preload"
		as="font"
		type="font/woff2"
		href="/fonts/poppins/poppins-latin-400-normal.woff2"
		crossorigin="anonymous"
	/>
	<link
		rel="preload"
		as="font"
		type="font/woff2"
		href="/fonts/poppins/poppins-latin-600-normal.woff2"
		crossorigin="anonymous"
	/>
	<title>{homeTitle}</title>
</svelte:head>

{#if hasVersions}
	<AlternateLinks
		links={alternateLinksOf(data.publicWebUrl, path, data.enabledLocales)}
		locale={data.locale}
	/>
{/if}

{#key locale}
	<SkipLink />
	<AppBackground />
	<SiteHeader
		{lang}
		signedIn={data.account.signedIn}
		isAdmin={data.account.isAdmin}
		avatar={data.account.avatar}
	/>
	<main id="contenido" tabindex="-1" data-width={mainWidthOf(path)}>
		{@render children()}
	</main>
	<SiteFooter
		{lang}
		redirectTo={`${page.url.pathname}${page.url.search}`}
		theme={appearance.theme}
		supportEmail={data.supportEmail}
		locale={data.locale}
		languages={path === '/admin' || path.startsWith('/admin/')
			? []
			: data.enabledLocales.map((code) => ({ code, name: LOCALE_NAMES[code] }))}
	/>
{/key}

<style>
	main {
		flex: 1;
		width: min(100%, 60rem);
		margin: 0 auto;
		padding: var(--space-24) var(--space-6) var(--space-8);
	}

	/* Ancho por ruta (RD-FR-22): administración 78 rem, portada 62 rem y fichas públicas y Precios 56 rem. */
	main[data-width='admin'] {
		width: min(100%, 78rem);
	}

	main[data-width='home'] {
		width: min(100%, 62rem);
	}

	main[data-width='narrow'] {
		width: min(100%, 56rem);
	}

	/* En móvil la píldora de la cabecera ocupa dos filas: el contenido empieza por debajo de ella. */
	@media (max-width: 40rem) {
		main {
			padding-top: calc(var(--space-24) + var(--space-12));
		}
	}

	main:focus {
		outline: none;
	}
</style>
