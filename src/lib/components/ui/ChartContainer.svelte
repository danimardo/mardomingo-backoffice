<script lang="ts">
	// Estados: cargando (`busy`, con la altura reservada), con datos y sin datos (`null`, «Sin datos»). Teclado: la gráfica no
	// tiene controles; la tabla equivalente es el contenido navegable. Temas: colores de tokens en claro y oscuro. Efectos
	// reducidos: sin transiciones propias.
	// Contenedor de gráficas del panel (DS-06, UX-08; T256). Muestra título, periodo, unidad («créditos») y vigencia, y siempre
	// incluye la tabla equivalente en el HTML: es el contenido sin JavaScript y lo que leen los lectores de pantalla. La gráfica
	// (LayerChart) va como `children`. Un día sin datos (`null`) se escribe como «Sin datos», no como cero. Con `busy`, el
	// contenedor reserva su altura para que la carga no mueva la página (sin CLS).
	import type { Snippet } from 'svelte';
	import * as m from '$lib/paraglide/messages.js';

	interface Point {
		readonly label: string;
		readonly value: number | null;
	}

	let {
		title,
		period,
		unit,
		validity,
		points,
		formatTag,
		busy = false,
		labelHeading = m.chart_day(),
		collapsible = false,
		children
	}: {
		title: string;
		period: string;
		unit: string;
		validity: string;
		points: readonly Point[];
		/** Etiqueta BCP 47 con la que se escriben las cifras. */
		formatTag: string;
		busy?: boolean;
		/** Encabezado de la primera columna de la tabla equivalente; por defecto, «Día». */
		labelHeading?: string;
		/** La tabla equivalente queda plegada en un `<details>` nativo (sin JavaScript) para no alargar la página. */
		collapsible?: boolean;
		children?: Snippet;
	} = $props();

	// Millares separados también con cuatro cifras, como en el resto de importes.
	const numbers = $derived(new Intl.NumberFormat(formatTag, { useGrouping: 'always' }));
</script>

<figure class="chart" aria-busy={busy ? 'true' : undefined}>
	<figcaption>
		<h2>{title}</h2>
		<p>{m.chart_meta({ period, unit, validity })}</p>
	</figcaption>
	<div class="plot">
		{#if children}{@render children()}{/if}
	</div>
	<svelte:element this={collapsible ? 'details' : 'div'}>
		{#if collapsible}<summary>{m.chart_table_toggle({ title })}</summary>{/if}
		<table>
			<caption>{title}</caption>
			<thead>
				<tr>
					<th scope="col">{labelHeading}</th>
					<th scope="col" class="num">{unit}</th>
				</tr>
			</thead>
			<tbody>
				{#each points as point, index (index)}
					<tr>
						<td>{point.label}</td>
						<td class="num"
							>{point.value === null ? m.chart_no_data() : numbers.format(point.value)}</td
						>
					</tr>
				{/each}
			</tbody>
		</table>
	</svelte:element>
</figure>

<style>
	.chart {
		margin: 0;
		display: grid;
		gap: 0.75rem;
	}
	.plot {
		min-height: 12rem;
		min-width: 0;
		color: var(--color-chart-axis-label);
	}
	table {
		width: 100%;
		border-collapse: collapse;
		font-variant-numeric: tabular-nums;
	}
	th,
	td {
		padding: 0.4rem 0.6rem;
		text-align: start;
		border-top: 1px solid var(--border-subtle);
	}
	th + th,
	td + td {
		border-inline-start: 1px solid var(--border-subtle);
	}
	summary {
		min-height: 44px;
		display: flex;
		align-items: center;
		cursor: pointer;
		color: var(--color-text-secondary);
	}
	summary:focus-visible {
		outline: 2px solid var(--color-focus-ring);
		outline-offset: 2px;
	}
	.num {
		text-align: end;
	}
</style>
