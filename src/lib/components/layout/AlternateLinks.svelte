<script lang="ts">
	// Versiones por idioma de una página pública (BE-FR-118, ID-FR-012): `canonical` propio, un `alternate` por idioma activo
	// y `x-default`. Solo escribe en `<head>`: no tiene parte visible. Con un solo idioma no publica nada.
	interface Link {
		readonly hreflang: string;
		readonly href: string;
	}

	interface Props {
		/** Una por versión de la página, con `x-default`; vacía con un solo idioma. */
		links: readonly Link[];
		/** Idioma en el que se está sirviendo. */
		locale: string;
	}

	let { links, locale }: Props = $props();
	const canonical = $derived(links.find((link) => link.hreflang === locale));
</script>

<svelte:head>
	{#if canonical !== undefined}
		<link rel="canonical" href={canonical.href} />
	{/if}
	{#each links as link (link.hreflang)}
		<link rel="alternate" hreflang={link.hreflang} href={link.href} />
	{/each}
</svelte:head>
