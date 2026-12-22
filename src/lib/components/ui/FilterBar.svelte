<!-- @promovido-de patterns/FilterBar.svelte -->
<script lang="ts">
	// Barra de filtros (RD-FR-12, UX-09): un formulario GET en una fila que envuelve, con un botón «Aplicar» visible. Funciona
	// sin JavaScript y la URL conserva los filtros. Los campos llegan como `children` (cada uno con su etiqueta).
	import type { Snippet } from 'svelte';
	import Button from './Button.svelte';

	interface Props {
		/** Texto del botón (Paraglide, lo pone la pantalla). */
		applyLabel: string;
		/** Nombre accesible del grupo de filtros. */
		label: string;
		/** Destino del GET; sin valor, la propia página. */
		action?: string;
		/** Id del formulario: permite paginar con botones `form=`. */
		id?: string;
		variant?: 'primary' | 'secondary';
		children: Snippet;
	}

	let { applyLabel, label, action, id, variant = 'secondary', children }: Props = $props();
</script>

<form {id} class="filters" method="GET" {action} aria-label={label}>
	{@render children()}
	<div class="apply"><Button type="submit" {variant}>{applyLabel}</Button></div>
</form>

<style>
	.filters {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		gap: var(--space-3) var(--space-4);
		margin-block-end: var(--space-4);
	}

	.filters > :global(*:not(.apply)) {
		flex: 1 1 10rem;
		min-width: 0;
	}

	.apply {
		flex: none;
	}
</style>
