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
		/* Arriba: una ayuda o un error bajo un campo no descuadra a los demás. */
		align-items: flex-start;
		gap: var(--space-3) var(--space-4);
		margin-block-end: var(--space-4);
	}

	.filters > :global(*:not(.apply)) {
		flex: 1 1 10rem;
		min-width: 0;
	}

	/* Un desplegable necesita sitio para su opción más larga sin cortarla. */
	.filters > :global(*:not(.apply):has(select)) {
		flex-basis: 15rem;
		min-width: min(100%, 15rem);
	}

	/* El botón queda a la altura de los controles: baja lo que ocupan la etiqueta y su hueco. */
	.apply {
		flex: none;
		margin-block-start: calc(var(--font-size-sm) * 1.5 + var(--space-2));
	}
</style>
