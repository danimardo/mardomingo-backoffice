<script lang="ts">
	// Documento legal vigente (W04–W07; T351). Siempre sobre una superficie opaca: es texto largo que se lee entero y no
	// admite cristal (16.3). El HTML lo genera el servidor con `renderMarkdown`, que escapa toda la entrada.
	import type { Snippet } from 'svelte';
	import Banner from '$lib/components/ui/Banner.svelte';
	import * as m from '$lib/paraglide/messages.js';

	interface Props {
		title: string;
		version: string;
		/** Día de publicación (`YYYY-MM-DD`). */
		publishedOn: string;
		/** HTML ya generado y escapado por el servidor. */
		contentHtml: string;
		/** Idioma del texto enseñado. */
		contentLang?: 'es' | 'en';
		/** Dirección del español vinculante; solo cuando la página está en otro idioma (ID-FR-022). */
		bindingHref?: string | null;
		/** Contenido propio de la pantalla (la lista de cookies), dentro de la misma tarjeta. */
		children?: Snippet;
	}

	let {
		title,
		version,
		publishedOn,
		contentHtml,
		contentLang = 'es',
		bindingHref = null,
		children
	}: Props = $props();
</script>

<article class="legal">
	<h1>{title}</h1>
	<p class="meta">{m.legal_document_meta({ version, date: publishedOn })}</p>
	{#if bindingHref !== null}
		<Banner level="info">
			{m.legal_binding_notice()}
			<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- dirección resuelta en el servidor -->
			<a href={bindingHref} hreflang="es" rel="alternate" data-sveltekit-reload
				>{m.legal_binding_link()}</a
			>
		</Banner>
	{/if}
	<div class="content" lang={contentLang}>
		<!-- eslint-disable-next-line svelte/no-at-html-tags -- HTML escapado por `renderMarkdown` (T347), no entrada de usuario -->
		{@html contentHtml}
	</div>
	{@render children?.()}
</article>

<style>
	/* Tarjeta opaca de 48 rem y texto con anchura de lectura de 46 rem. */
	.legal {
		box-sizing: border-box;
		width: min(100%, 48rem);
		margin: 0 auto;
		padding: var(--space-8);
		background: var(--surface-raised);
		border: 1px solid var(--border-subtle);
		border-radius: var(--radius-xl);
		overflow-wrap: break-word;
	}

	h1 {
		margin: 0;
		font-size: var(--font-size-2xl);
		font-weight: var(--font-weight-title);
	}

	.meta {
		margin: var(--space-1) 0 var(--space-4);
		color: var(--color-text-muted);
		font-size: var(--font-size-sm);
	}

	.content {
		max-width: 46rem;
	}

	.content :global(p) {
		margin: 0 0 var(--space-3);
	}

	.content :global(h2),
	.content :global(h3) {
		margin: var(--space-6) 0 var(--space-2);
		font-size: var(--font-size-lg);
		font-weight: var(--font-weight-title);
	}

	.content :global(strong) {
		font-weight: var(--font-weight-title);
	}

	.content :global(a) {
		text-decoration: underline;
	}

	@media (max-width: 43.75rem) {
		.legal {
			padding: var(--space-4);
		}
	}
</style>
