<script lang="ts">
	// Gráfica de barras del panel (BE-FR-114, UX-08). SVG propio con atributos de presentación: se pinta en el servidor, sin
	// JavaScript y sin atributos `style`, que la CSP (`style-src 'self'`) bloquea. Los valores exactos están en la tabla
	// equivalente de `ChartContainer`, por eso el dibujo se oculta a los lectores de pantalla. «Sin datos» (`null`) no dibuja
	// barra, a diferencia del cero, que deja una marca en la base. Colores: solo tokens.
	import * as m from '$lib/paraglide/messages.js';

	interface Point {
		readonly label: string;
		readonly value: number | null;
	}

	interface Props {
		points: readonly Point[];
		/** Etiqueta BCP 47 con la que se escriben las cifras. */
		formatTag: string;
		/** `vertical` para series de tiempo; `horizontal` para categorías con nombres largos. */
		orientation?: 'vertical' | 'horizontal';
		tone?: 'primary' | 'secondary';
	}

	let { points, formatTag, orientation = 'vertical', tone = 'primary' }: Props = $props();

	const HEIGHT = 160;
	const numbers = $derived(
		new Intl.NumberFormat(formatTag, { useGrouping: 'always', maximumFractionDigits: 2 })
	);

	const max = $derived(Math.max(0, ...points.map((point) => point.value ?? 0)));
	const hasData = $derived(points.some((point) => point.value !== null));
	const share = (value: number): number => (max <= 0 ? 0 : (Math.max(0, value) / max) * 100);
	const slot = $derived(100 / Math.max(points.length, 1));
</script>

{#if !hasData}
	<p class="empty">{m.chart_no_data()}</p>
{:else if orientation === 'vertical'}
	<div class="bars {tone}" aria-hidden="true">
		<p class="scale">{numbers.format(max)}</p>
		<svg width="100%" height={HEIGHT} focusable="false">
			<line class="axis" x1="0" x2="100%" y1={HEIGHT - 1} y2={HEIGHT - 1} />
			{#each points as point, index (index)}
				{#if point.value !== null}
					{@const height = Math.max(2, (share(point.value) / 100) * (HEIGHT - 2))}
					<rect
						class="bar"
						x="{index * slot + slot * 0.15}%"
						y={HEIGHT - height}
						width="{slot * 0.7}%"
						{height}
						rx="2"><title>{point.label}: {numbers.format(point.value)}</title></rect
					>
				{/if}
			{/each}
		</svg>
		<p class="ends">
			<span>{points[0]?.label}</span>
			{#if points.length > 1}<span>{points.at(-1)?.label}</span>{/if}
		</p>
	</div>
{:else}
	<ul class="rows {tone}" aria-hidden="true">
		{#each points as point, index (index)}
			<li>
				<span class="name">{point.label}</span>
				<span class="value"
					>{point.value === null ? m.chart_no_data() : numbers.format(point.value)}</span
				>
				<svg width="100%" height="10" focusable="false">
					<rect class="track" x="0" y="0" width="100%" height="10" rx="5" />
					{#if point.value !== null}
						<rect class="bar" x="0" y="0" width="{share(point.value)}%" height="10" rx="5" />
					{/if}
				</svg>
			</li>
		{/each}
	</ul>
{/if}

<style>
	.empty,
	.scale,
	.ends {
		margin: 0;
		font-size: var(--font-size-sm);
		color: var(--text-muted);
	}

	svg {
		display: block;
		overflow: visible;
	}

	.bar {
		fill: var(--chart-1);
	}

	.secondary .bar {
		fill: var(--chart-2);
	}

	.axis {
		stroke: var(--border-strong);
	}

	.track {
		fill: var(--surface-sunken);
	}

	.ends {
		display: flex;
		justify-content: space-between;
		gap: var(--space-3);
		padding-block-start: var(--space-1);
	}

	.rows {
		display: grid;
		gap: var(--space-3);
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.rows li {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		gap: var(--space-1) var(--space-3);
		color: var(--color-text-primary);
		font-size: var(--font-size-sm);
	}

	.name {
		overflow-wrap: anywhere;
	}

	.value {
		font-variant-numeric: tabular-nums;
	}

	.rows svg {
		grid-column: 1 / -1;
	}

	@media (forced-colors: active) {
		.bar {
			fill: CanvasText;
		}

		.track {
			fill: Canvas;
		}
	}
</style>
