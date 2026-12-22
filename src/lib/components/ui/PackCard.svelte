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
		unit?: string;
		bonus?: string;
		vat?: string;
		rate?: string;
		/** Nivel del encabezado del nombre, según dónde se pinte. */
		level?: 2 | 3;
		children?: Snippet;
	}

	let {
		name,
		credits,
		price,
		ribbon = '',
		unit = '',
		bonus = '',
		vat = '',
		rate = '',
		level = 3,
		children
	}: Props = $props();
</script>

<article class="pack" class:best={ribbon !== ''}>
	{#if ribbon !== ''}<p class="ribbon">{ribbon}</p>{/if}
	<svelte:element this={`h${String(level)}`} class="name">{name}</svelte:element>
	{#if bonus !== ''}<p class="bonus">{bonus}</p>{/if}
	<p class="credits">{credits}</p>
	{#if unit !== ''}<p class="note">{unit}</p>{/if}
	<p class="price">
		<span>{price}</span>
		{#if vat !== ''}<span class="note">{vat}</span>{/if}
	</p>
	{#if rate !== ''}<p class="note">{rate}</p>{/if}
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

	.name {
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
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: var(--space-2);
	}

	.price,
	.note {
		color: var(--text-muted);
	}

	.note {
		margin: 0;
		font-size: var(--font-size-sm);
	}

	.bonus {
		align-self: flex-start;
		margin: 0;
		padding: 2px var(--space-3);
		border-radius: var(--radius-pill);
		background: var(--color-success-soft);
		color: var(--text-success);
		font-size: var(--font-size-sm);
	}

	.action {
		display: grid;
		margin-block-start: auto;
		padding-block-start: var(--space-3);
	}

	@media (forced-colors: active) {
		.best {
			border-width: 2px;
		}
	}
</style>
