<!-- @promovido-de data/StatCard.svelte -->
<script lang="ts">
	// Cifra con etiqueta (RD-FR-12): una etiqueta pequeña y el valor ya formateado por quien llama; nunca recalcula dinero.
	// La cifra no se parte en líneas y usa cifras tabulares (RD-FR-08). Es una `div` de datos, sin comportamiento.
	interface Props {
		label: string;
		value: string;
		hint?: string;
	}

	let { label, value, hint = '' }: Props = $props();
</script>

<div class="stat">
	<span class="label">{label}</span>
	<b class="value">{value}</b>
	{#if hint !== ''}<span class="hint">{hint}</span>{/if}
</div>

<style>
	.stat {
		display: flex;
		flex-direction: column;
		gap: var(--space-1);
		min-width: 0;
		font-family: var(--font-ui);
	}

	.label,
	.hint {
		font-size: var(--font-size-sm);
		color: var(--text-muted);
	}

	.value {
		font-size: var(--font-size-xl);
		font-weight: var(--font-weight-subtitle);
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
		color: var(--color-text-primary);
	}
</style>
