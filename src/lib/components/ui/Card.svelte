<script lang="ts">
	// Tarjeta opaca para formularios, datos y textos (RD-FR-12; principio XIII: sin cristal). Con `title` es una región con
	// nombre (`section` + `h2`); sin él, un bloque sin semántica propia. El tono `danger` marca el borde de lo irreversible.
	import type { Snippet } from 'svelte';
	import type { HelpContent } from '$lib/shared/help';
	import FieldHelp from './FieldHelp.svelte';

	interface Props {
		title?: string;
		/** Idioma del título cuando no es el de la página (ID-FR-005). */
		titleLang?: string | undefined;
		/** Id del encabezado: obligatorio si hay `title`; sirve además de ancla. */
		id?: string;
		tone?: 'default' | 'danger';
		/** Ayuda «?» de la tarjeta, abajo a la derecha. Sin `title` hacen falta `helpId` y `helpSubject`. */
		help?: HelpContent | undefined;
		helpId?: string | undefined;
		helpSubject?: string | undefined;
		children: Snippet;
	}

	let {
		title = '',
		titleLang,
		id,
		tone = 'default',
		help,
		helpId,
		helpSubject,
		children
	}: Props = $props();
</script>

{#if title !== ''}
	<section class="card {tone}" aria-labelledby={id}>
		<h2 {id} lang={titleLang}>{title}</h2>
		{@render children()}
		{#if help !== undefined}
			<div class="card-help">
				<FieldHelp id={helpId ?? id ?? ''} subject={helpSubject ?? title} {help} />
			</div>
		{/if}
	</section>
{:else}
	<div class="card {tone}">
		{@render children()}
		{#if help !== undefined}
			<div class="card-help">
				<FieldHelp id={helpId ?? id ?? ''} subject={helpSubject ?? title} {help} />
			</div>
		{/if}
	</div>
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

	/* El «?» abajo a la derecha, sin ensanchar la tarjeta: su zona táctil entra en el relleno. */
	.card-help {
		display: flex;
		justify-content: flex-end;
		margin-block: auto calc(-1 * var(--space-3));
		margin-inline-end: calc(-1 * var(--space-3));
	}

	.card-help > :global(.field-help) {
		margin: 0;
	}
</style>
