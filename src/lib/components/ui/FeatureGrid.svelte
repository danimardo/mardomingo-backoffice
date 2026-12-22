<script lang="ts">
	// Rejilla de ventajas de la portada, «Bajo el capó» (rediseño 004, RD-FR-22): tarjeta opaca con un icono (Lucide, vía
	// Icon), título y una línea por ventaja. Dos columnas en móvil.
	import Icon from './Icon.svelte';
	import type { IconName } from './icons';

	interface Feature {
		readonly icon: IconName;
		readonly title: string;
		readonly text: string;
	}

	interface Props {
		eyebrow?: string;
		title: string;
		features: readonly Feature[];
	}

	let { eyebrow = '', title, features }: Props = $props();
</script>

<section class="grid" aria-labelledby="hood-titulo">
	{#if eyebrow !== ''}<p class="eyebrow">{eyebrow}</p>{/if}
	<h2 id="hood-titulo">{title}</h2>
	<ul>
		{#each features as feature (feature.title)}
			<li>
				<span class="icon"><Icon name={feature.icon} size={22} strokeWidth={1.5} /></span>
				<strong>{feature.title}</strong>
				<span>{feature.text}</span>
			</li>
		{/each}
	</ul>
</section>

<style>
	.grid {
		padding: var(--space-6) var(--space-5);
		border: 1px solid var(--border-subtle);
		border-radius: var(--radius-xl);
		background: var(--surface-raised);
		text-align: center;
	}

	.eyebrow {
		margin: 0 0 var(--space-1);
		font-size: var(--font-size-sm);
		font-weight: var(--font-weight-control);
		color: var(--color-text-secondary);
	}

	h2 {
		margin: 0 0 var(--space-6);
		font-size: var(--font-size-xl);
		font-weight: var(--font-weight-title);
	}

	ul {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(10.5rem, 1fr));
		gap: var(--space-6) var(--space-5);
		margin: 0;
		padding: 0;
		list-style: none;
	}

	li {
		display: grid;
		justify-items: center;
		align-content: start;
		gap: var(--space-1);
		min-width: 0;
		color: var(--color-text-secondary);
		font-size: var(--font-size-sm);
	}

	.icon {
		display: grid;
		place-items: center;
		inline-size: 2.75rem;
		block-size: 2.75rem;
		margin-block-end: var(--space-2);
		border: 1px solid var(--border-subtle);
		border-radius: var(--radius-lg);
		background: var(--surface-selected);
		color: var(--text-interactive);
	}

	strong {
		font-weight: var(--font-weight-subtitle);
		color: var(--color-text-primary);
	}

	@media (max-width: 43.75rem) {
		ul {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}
</style>
