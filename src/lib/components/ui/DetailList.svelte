<script lang="ts">
	// Ficha de pares etiqueta/valor (RD-FR-12): una `dl` real. Los valores técnicos (ids, claves) van en monoespaciado y se
	// desplazan en horizontal en vez de desbordar.
	interface Item {
		readonly label: string;
		readonly value: string;
		readonly mono?: boolean;
		/** Idioma del valor cuando no es el de la página (ID-FR-005). */
		readonly valueLang?: string | undefined;
	}

	let { items }: { items: readonly Item[] } = $props();
</script>

<dl class="details">
	{#each items as item, index (index)}
		<div class="row">
			<dt>{item.label}</dt>
			<dd class:mono={item.mono === true} lang={item.valueLang}>{item.value}</dd>
		</div>
	{/each}
</dl>

<style>
	.details {
		display: grid;
		margin: 0;
		font-family: var(--font-ui);
	}

	.row {
		display: grid;
		grid-template-columns: minmax(8rem, 14rem) minmax(0, 1fr);
		gap: var(--space-3);
		padding-block: var(--space-2);
		border-top: 1px solid var(--border-subtle);
	}

	.row:first-child {
		border-top: none;
	}

	dt {
		color: var(--text-muted);
	}

	dd {
		margin: 0;
		overflow-x: auto;
	}

	.mono {
		font-family: var(--font-mono);
		font-size: var(--font-size-sm);
	}

	@media (max-width: 43.75rem) {
		.row {
			grid-template-columns: minmax(0, 1fr);
			gap: var(--space-1);
		}
	}
</style>
