<!-- @promovido-de data/ProductCard.svelte -->
<script lang="ts">
	// Paquete de créditos (RD-FR-12): nombre, créditos, precio ya formateado y una acción. La etiqueta de «más ventajoso»
	// la pone quien llama (Paraglide); si se da, el paquete se resalta con borde y cinta de texto.
	import type { Snippet } from 'svelte';

	interface Props {
		name: string;
		credits: string;
		price: string;
		/** Texto de la cinta («Más ventajoso»); sin valor, no hay cinta. */
		ribbon?: string;
		children?: Snippet;
	}

	let { name, credits, price, ribbon = '', children }: Props = $props();
</script>

<article class="pack" class:best={ribbon !== ''}>
	{#if ribbon !== ''}<p class="ribbon">{ribbon}</p>{/if}
	<h3>{name}</h3>
	<p class="credits">{credits}</p>
	<p class="price">{price}</p>
	{#if children !== undefined}<div class="action">{@render children()}</div>{/if}
</article>

<style>
	.pack {
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
		padding: var(--space-5);
		border: 1px solid var(--border-strong);
		border-radius: var(--radius-lg);
		background: var(--surface-raised);
		font-family: var(--font-ui);
	}

	.best {
		border-color: var(--interactive-primary);
		background: var(--surface-selected);
	}

	.ribbon {
		align-self: flex-start;
		margin: 0;
		padding: 2px var(--space-3);
		border-radius: var(--radius-pill);
		background: var(--interactive-primary);
		color: var(--color-on-primary);
		font-size: var(--font-size-sm);
	}

	h3 {
		margin: 0;
		font-size: var(--font-size-lg);
	}

	.credits,
	.price {
		margin: 0;
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}

	.credits {
		font-size: var(--font-size-xl);
		font-weight: var(--font-weight-subtitle);
	}

	.price {
		color: var(--text-muted);
	}

	.action {
		margin-block-start: var(--space-2);
	}

	@media (forced-colors: active) {
		.best {
			border-width: 2px;
		}
	}
</style>
