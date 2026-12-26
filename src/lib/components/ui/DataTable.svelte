<!-- @promovido-de data/DataTable.svelte -->
<script lang="ts">
	// Estados: orden activo anunciado con `aria-sort`; sin filas, el llamador muestra `EmptyState`. Teclado: los encabezados de
	// orden son enlaces GET enfocables y el contenedor con desplazamiento también. Temas: colores de tokens en claro y oscuro.
	// Efectos reducidos: sin transiciones ni cristal propios.
	// Tabla de datos del panel (DS-06; T255). Encabezados `th scope="col"` con `aria-sort`; el orden es un enlace GET (sin
	// JavaScript). Las columnas se separan con un divisor (BE-FR-115). En pantallas estrechas cada fila es una tarjeta y, si la
	// tabla se puede ordenar, los encabezados con enlace quedan a la vista como fila de botones de orden (BE-FR-116).
	import type { Snippet } from 'svelte';
	import type { HelpContent } from '$lib/shared/help';
	import FieldHelp from './FieldHelp.svelte';

	interface Column {
		readonly key: string;
		readonly label: string;
		readonly align?: 'start' | 'end';
		readonly sortHref?: string;
		readonly sort?: 'ascending' | 'descending' | 'none';
		/** Ayuda «?» del encabezado. En móvil el encabezado queda a la vista para que se pueda abrir. */
		readonly help?: HelpContent | undefined;
	}

	let {
		caption,
		columns,
		rows,
		hideCaption = false,
		cell: custom
	}: {
		caption: string;
		columns: readonly Column[];
		rows: readonly (readonly string[])[];
		/** La región y la tabla conservan el nombre, pero el título no se pinta (la tarjeta ya lo dice). */
		hideCaption?: boolean;
		/** Contenido propio de una celda (enlace, chip); recibe el texto de la celda y su columna y fila. */
		cell?: Snippet<[string, string, number]>;
	} = $props();

	const sortable = $derived(
		columns.some((column) => column.sortHref !== undefined || column.help !== undefined)
	);
</script>

<!-- Los roles explícitos de table, row, columnheader y cell conservan la semántica cuando el CSS cambia `display` a bloque en móvil (filas-tarjeta). -->
<!-- Un contenedor desplazable debe poder enfocarse para recorrerlo con teclado (WCAG 2.1.1). -->
<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<div class="scroll" role="region" aria-label={caption} tabindex="0">
	<!-- svelte-ignore a11y_no_redundant_roles -->
	<table role="table">
		<caption class:hidden={hideCaption}>{caption}</caption>
		<thead class:sortable>
			<!-- svelte-ignore a11y_no_redundant_roles -->
			<tr role="row">
				{#each columns as column (column.key)}
					<th
						scope="col"
						role="columnheader"
						class={column.align === 'end' ? 'num' : undefined}
						aria-sort={column.sort ?? undefined}
						aria-label={column.help === undefined ? undefined : column.label}
					>
						{#if column.sortHref}
							{@const href = column.sortHref}
							<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- el llamador pasa la ruta ya resuelta, como Button -->
							<a class="sort" {href}
								>{column.label}{#if column.sort === 'ascending'}<span aria-hidden="true">
										▲</span
									>{:else if column.sort === 'descending'}<span aria-hidden="true"> ▼</span>{/if}</a
							>
						{:else}
							{column.label}
						{/if}
						{#if column.help !== undefined}
							<FieldHelp id="col-{column.key}" subject={column.label} help={column.help} />
						{/if}
					</th>
				{/each}
			</tr>
		</thead>
		<tbody>
			{#each rows as row, index (index)}
				<!-- svelte-ignore a11y_no_redundant_roles -->
				<tr role="row">
					{#each row as cell, cellIndex (cellIndex)}
						<td
							role="cell"
							data-l={columns[cellIndex]?.label}
							class={columns[cellIndex]?.align === 'end' ? 'num' : undefined}
							>{#if custom !== undefined}{@render custom(
									cell,
									columns[cellIndex]?.key ?? '',
									index
								)}{:else}{cell}{/if}</td
						>
					{/each}
				</tr>
			{/each}
		</tbody>
	</table>
</div>

<style>
	.scroll {
		overflow-x: auto;
		border: 1px solid var(--border-subtle);
		border-radius: 0.5rem;
	}
	.scroll:focus-visible {
		outline: 2px solid var(--color-focus-ring);
		outline-offset: 2px;
	}
	table {
		width: 100%;
		border-collapse: collapse;
		font-variant-numeric: tabular-nums;
	}
	caption {
		text-align: start;
		padding: 0.5rem 0.75rem;
		color: var(--color-text-secondary);
	}
	.hidden {
		position: absolute;
		inline-size: 1px;
		block-size: 1px;
		overflow: hidden;
		clip-path: inset(50%);
	}
	th,
	td {
		padding: 0.5rem 0.75rem;
		text-align: start;
		border-top: 1px solid var(--border-subtle);
	}
	th + th,
	td + td {
		border-inline-start: 1px solid var(--border-subtle);
	}
	.sort {
		display: inline-block;
		min-height: 24px;
		white-space: nowrap;
	}
	.num {
		text-align: end;
	}

	/* Móvil (RD-FR-07): cada fila es una tarjeta con la etiqueta de la columna en cada celda. Los `role` explícitos
	   conservan la semántica de tabla al cambiar `display`; el `thead` se oculta solo a la vista. */
	@media (max-width: 43.75rem) {
		.scroll {
			overflow-x: visible;
			border: none;
		}

		table,
		caption,
		tbody,
		tr,
		td {
			display: block;
		}

		thead {
			position: absolute;
			inline-size: 1px;
			block-size: 1px;
			overflow: hidden;
			clip-path: inset(50%);
		}

		thead.sortable {
			position: static;
			inline-size: auto;
			block-size: auto;
			overflow: visible;
			clip-path: none;
			display: block;
		}

		thead.sortable tr {
			display: flex;
			flex-wrap: wrap;
			gap: var(--space-2);
			border: none;
			background: none;
		}

		thead.sortable th {
			padding: 0;
			border: none;
		}

		thead.sortable th:not(:has(a), :has(:global(button))) {
			position: absolute;
			inline-size: 1px;
			block-size: 1px;
			overflow: hidden;
			clip-path: inset(50%);
		}

		thead.sortable th:has(:global(button)):not(:has(a)) {
			display: flex;
			align-items: center;
			gap: var(--space-2);
			color: var(--color-text-secondary);
		}

		thead.sortable a {
			display: inline-flex;
			align-items: center;
			min-height: 44px;
			padding: 0 var(--space-3);
			border: 1px solid var(--border-subtle);
			border-radius: var(--radius-pill);
		}

		tbody tr {
			margin-block-end: var(--space-3);
			border: 1px solid var(--border-subtle);
			border-radius: var(--radius-lg);
			background: var(--surface-raised);
		}

		td {
			display: flex;
			/* El valor que no cabe junto a la etiqueta (un chip, un email) baja a otra línea en vez de desbordar. */
			flex-wrap: wrap;
			justify-content: flex-end;
			gap: var(--space-1) var(--space-3);
			border-top: 1px solid var(--border-subtle);
			border-inline-start: none;
			text-align: end;
			/* Un email o un identificador largo se parte en vez de desbordar la tarjeta (UX-13). */
			overflow-wrap: anywhere;
		}

		td:first-child {
			border-top: none;
		}

		td::before {
			content: attr(data-l);
			flex: none;
			margin-inline-end: auto;
			color: var(--color-text-secondary);
			text-align: start;
		}
	}
</style>
