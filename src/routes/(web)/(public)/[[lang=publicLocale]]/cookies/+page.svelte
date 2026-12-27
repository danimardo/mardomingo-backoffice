<script lang="ts">
	// W06 · Documento de cookies y, debajo, la declaración técnica de las cookies que emite la web (T351): la de sesión y las
	// de preferencias. Son todas técnicas, por eso no hay banner de consentimiento (BE-FR-60).
	import DataTable from '$lib/components/ui/DataTable.svelte';
	import LegalDocument from '$lib/components/legal/LegalDocument.svelte';
	import * as m from '$lib/paraglide/messages.js';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const columns = [
		{ key: 'name', label: m.legal_cookies_col_name(), align: 'start' as const },
		{ key: 'purpose', label: m.legal_cookies_col_purpose(), align: 'start' as const },
		{ key: 'duration', label: m.legal_cookies_col_duration(), align: 'start' as const }
	];
	// Sobre HTTPS, Better Auth antepone `__Secure-` al nombre de la cookie de sesión.
	const sessionCookie = $derived(
		`${data.publicWebUrl.startsWith('https:') ? '__Secure-' : ''}better-auth.session_token`
	);
	const rows = $derived([
		[sessionCookie, m.legal_cookies_session(), m.legal_cookies_session_duration()],
		['mdm_theme', m.legal_cookies_theme(), m.legal_cookies_preference_duration()],
		// La cookie de idioma solo se escribe cuando hay más de uno.
		...(data.enabledLocales.length > 1
			? [['mm_locale', m.legal_cookies_locale(), m.legal_cookies_preference_duration()]]
			: []),
		['mm_currency', m.legal_cookies_currency(), m.legal_cookies_preference_duration()]
	]);
</script>

<svelte:head>
	<title>{m.legal_cookies_title()}</title>
</svelte:head>

<LegalDocument
	title={m.legal_cookies_title()}
	version={data.document.version}
	publishedOn={data.document.publishedOn}
	contentHtml={data.document.contentHtml}
	contentLang={data.document.contentLang}
	bindingHref={data.bindingHref}
>
	<section aria-labelledby="cookies-lista">
		<h2 id="cookies-lista">{m.legal_cookies_list_title()}</h2>
		<DataTable caption={m.legal_cookies_list_caption()} {columns} {rows} />
	</section>
</LegalDocument>

<style>
	h2 {
		font-size: var(--font-size-lg);
	}
</style>
