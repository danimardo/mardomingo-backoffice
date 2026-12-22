<script lang="ts">
	// Lista de ventajas con punto de marca (RD-FR-12). Una `ul` real; el punto es decorativo.
	let { items }: { items: readonly string[] } = $props();
</script>

<ul class="included">
	{#each items as item, index (index)}
		<li>{item}</li>
	{/each}
</ul>

<style>
	.included {
		display: grid;
		gap: var(--space-2);
		margin: 0;
		padding: 0;
		list-style: none;
		font-family: var(--font-ui);
	}

	li {
		display: flex;
		gap: var(--space-3);
		align-items: flex-start;
	}

	li::before {
		content: '';
		flex: none;
		inline-size: 8px;
		block-size: 8px;
		margin-block-start: 0.55em;
		border-radius: 50%;
		background: var(--interactive-primary);
	}

	@media (forced-colors: active) {
		li::before {
			background: CanvasText;
		}
	}
</style>
