<!-- @promovido-de patterns/FilterBar.svelte -->
<script lang="ts">
	// Barra de filtros (RD-FR-12, UX-09): un formulario GET en una rejilla que envuelve, con un botón «Aplicar» visible. Funciona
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

<form {id} class="filters field-rows" method="GET" {action} aria-label={label}>
	{@render children()}
	<div class="apply"><Button type="submit" {variant}>{applyLabel}</Button></div>
</form>

<style>
	/* Rejilla y no flex: las pistas compartidas (`field-rows`, app.css) alinean etiquetas y controles de una fila. */
	.filters {
		display: grid;
		/* 14 rem: la opción más larga de un desplegable cabe sin cortarse. `auto-fill`: pocos campos no se estiran. */
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 14rem), 1fr));
		/* La separación entre filas y con lo que sigue la da el margen de cada celda (`field-rows`, app.css). */
		column-gap: var(--space-4);
	}

	/* El botón ocupa las mismas pistas que un campo y se coloca en la del control. */
	.apply {
		display: grid;
		grid-row: span 4;
		grid-template-rows: subgrid;
		row-gap: 0;
		justify-items: start;
	}

	.apply > :global(*) {
		grid-row: 2;
		align-self: start;
		margin-block-start: var(--space-2);
	}
</style>
