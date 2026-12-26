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
		/** Ayuda «?» de la tarjeta, a la derecha de la fila del título (sin título, en la primera fila). Sin `title` hacen falta `helpId` y `helpSubject`. */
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

	const buttonId = $derived(helpId ?? id ?? '');
	const subject = $derived(helpSubject ?? title);
</script>

{#if title !== ''}
	<section class="card {tone}" aria-labelledby={id}>
		{#if help === undefined}
			<h2 {id} lang={titleLang}>{title}</h2>
		{:else}
			<div class="card-head">
				<h2 {id} lang={titleLang}>{title}</h2>
				<FieldHelp id={buttonId} {subject} {help} />
			</div>
		{/if}
		{@render children()}
	</section>
{:else}
	<div class="card {tone}" class:corner={help !== undefined}>
		{@render children()}
		{#if help !== undefined}
			<div class="card-help"><FieldHelp id={buttonId} {subject} {help} /></div>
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

	/* El «?» va en la fila del título, a la derecha y centrado con él. Los márgenes negativos iguales dejan el botón de
	   44 px sin agrandar la fila y llevan el círculo hasta el borde del contenido. */
	.card-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-4);
	}

	.card-head > h2 {
		flex: 1;
		min-width: 0;
		overflow-wrap: anywhere;
	}

	.card-head > :global(.field-help) {
		margin-inline: 0 -12px;
	}

	/* Sin título, en la esquina y centrado con la primera línea del contenido, que le deja sitio. */
	.corner {
		position: relative;
	}

	/* Margen y no relleno: si la primera fila es un recuadro (aviso), el «?» queda fuera de él. */
	.corner > :global(:first-child) {
		margin-inline-end: var(--space-8);
	}

	.card-help {
		position: absolute;
		/* Relleno de la tarjeta más media línea de texto (0,75 rem) menos medio botón. */
		inset-block-start: calc(var(--space-6) + 0.75rem - 22px);
		inset-inline-end: var(--space-3);
		display: flex;
	}

	.card-help > :global(.field-help) {
		margin: 0;
	}

	/* Un aviso, una ficha o un estado vacío empiezan con su propio relleno: el «?» baja hasta su primera línea. */
	.corner:has(> :global(.notice:first-child)) > .card-help {
		margin-block-start: var(--space-3);
	}

	.corner:has(> :global(.details:first-child)) > .card-help {
		margin-block-start: var(--space-2);
	}

	.corner:has(> :global(.empty:first-child)) > .card-help {
		margin-block-start: var(--space-6);
	}
</style>
