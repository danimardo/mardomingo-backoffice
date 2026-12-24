<!-- @promovido-de navigation/SegmentedControl.svelte -->
<script lang="ts">
	// Rangos predefinidos (BE-FR-114): enlaces GET en una fila que envuelve; el activo lleva `aria-current`. Sin JavaScript.
	interface Item {
		readonly label: string;
		readonly href: string;
		readonly current: boolean;
	}

	let { label, items }: { label: string; items: readonly Item[] } = $props();
</script>

<nav aria-label={label}>
	<ul>
		{#each items as item (item.label)}
			{@const href = item.href}
			<li>
				<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- el llamador pasa la ruta ya resuelta, como Button -->
				<a {href} aria-current={item.current ? 'true' : undefined}>{item.label}</a>
			</li>
		{/each}
	</ul>
</nav>

<style>
	ul {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-2);
		margin: 0;
		padding: 0;
		list-style: none;
	}

	a {
		display: inline-flex;
		align-items: center;
		min-height: 44px;
		padding: 0 var(--space-4);
		border: 1px solid var(--border-strong);
		border-radius: var(--radius-pill);
		color: var(--color-text-primary);
		text-decoration: none;
	}

	a[aria-current='true'] {
		border-color: var(--interactive-primary);
		background: var(--surface-selected);
		font-weight: var(--font-weight-control);
	}

	a:focus-visible {
		outline: 2px solid var(--color-focus-ring);
		outline-offset: 2px;
	}
</style>
