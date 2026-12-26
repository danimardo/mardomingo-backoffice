<!-- @promovido-de data/StatCard.svelte -->
<script lang="ts">
	// Cifra con etiqueta (RD-FR-12): una etiqueta pequeña y el valor ya formateado por quien llama; nunca recalcula dinero.
	// La cifra no se parte en líneas y usa cifras tabulares (RD-FR-08). Es una `div` de datos, sin comportamiento.
	interface Props {
		label: string;
		value: string;
		hint?: string;
		/** Con id, la etiqueta es un encabezado `h2` (tarjetas de un resumen). */
		headingId?: string;
		/** El valor es un texto en palabras y puede partirse en pantallas estrechas; una cifra, nunca. */
		wrap?: boolean;
	}

	let { label, value, hint = '', headingId, wrap = false }: Props = $props();
</script>

<div class="stat">
	{#if headingId !== undefined}
		<h2 id={headingId} class="label">{label}</h2>
	{:else}
		<span class="label">{label}</span>
	{/if}
	<b class="value" class:wrap>{value}</b>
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

	h2.label {
		margin: 0;
		font-size: var(--font-size-lg);
		color: var(--color-text-primary);
		font-weight: var(--font-weight-control);
	}

	.value {
		font-size: var(--font-size-xl);
		font-weight: var(--font-weight-subtitle);
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
		color: var(--color-text-primary);
	}

	/* Un valor en palabras («sin uso registrado») puede no caber en otros idiomas (spec 007, SC-004). */
	@media (max-width: 40rem) {
		.value.wrap {
			white-space: normal;
		}
	}
</style>
