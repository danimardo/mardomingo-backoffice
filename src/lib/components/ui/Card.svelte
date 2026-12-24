<script lang="ts">
	// Tarjeta opaca para formularios, datos y textos (RD-FR-12; principio XIII: sin cristal). Con `title` es una región con
	// nombre (`section` + `h2`); sin él, un bloque sin semántica propia. El tono `danger` marca el borde de lo irreversible.
	import type { Snippet } from 'svelte';

	interface Props {
		title?: string;
		/** Idioma del título cuando no es el de la página (ID-FR-005). */
		titleLang?: string | undefined;
		/** Id del encabezado: obligatorio si hay `title`; sirve además de ancla. */
		id?: string;
		tone?: 'default' | 'danger';
		children: Snippet;
	}

	let { title = '', titleLang, id, tone = 'default', children }: Props = $props();
</script>

{#if title !== ''}
	<section class="card {tone}" aria-labelledby={id}>
		<h2 {id} lang={titleLang}>{title}</h2>
		{@render children()}
	</section>
{:else}
	<div class="card {tone}">{@render children()}</div>
{/if}

<style>
	.card {
		display: flex;
		flex-direction: column;
		gap: var(--space-4);
		min-width: 0;
		padding: var(--space-6);
		border: 1px solid var(--border-subtle);
		border-radius: var(--radius-lg);
		background: var(--surface-raised);
		font-family: var(--font-ui);
	}

	.danger {
		border-color: var(--color-danger);
	}

	h2 {
		margin: 0;
		font-size: var(--font-size-lg);
		color: var(--color-text-primary);
		scroll-margin-block-start: 6rem;
	}

	.card > :global(p) {
		margin: 0;
	}
</style>
