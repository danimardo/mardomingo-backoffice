<script lang="ts">
	// Rejilla de formulario de 12 columnas con huecos de 16 px (RD-FR-03, UX-19). Cada hijo directo declara su ancho con
	// `data-span="2..12"` (decisión de T011: atributo, sin envoltorio por celda, para no romper el marcado de los
	// formularios existentes). Sin `data-span`, el hijo ocupa las 12 columnas. En móvil (≤ 43,75 rem) los de 2 a 4
	// columnas pasan a 6 y el resto a 12. No tiene comportamiento: es solo maquetación.
	import type { Snippet } from 'svelte';

	let { children }: { children: Snippet } = $props();
</script>

<div class="grid">
	{@render children()}
</div>

<style>
	.grid {
		display: grid;
		grid-template-columns: repeat(12, minmax(0, 1fr));
		gap: var(--space-4);
	}

	.grid > :global(*) {
		grid-column: span 12;
		min-width: 0;
	}

	.grid > :global([data-span='2']) {
		grid-column: span 2;
	}

	.grid > :global([data-span='3']) {
		grid-column: span 3;
	}

	.grid > :global([data-span='4']) {
		grid-column: span 4;
	}

	.grid > :global([data-span='5']) {
		grid-column: span 5;
	}

	.grid > :global([data-span='6']) {
		grid-column: span 6;
	}

	.grid > :global([data-span='7']) {
		grid-column: span 7;
	}

	.grid > :global([data-span='8']) {
		grid-column: span 8;
	}

	.grid > :global([data-span='9']) {
		grid-column: span 9;
	}

	.grid > :global([data-span='10']) {
		grid-column: span 10;
	}

	.grid > :global([data-span='11']) {
		grid-column: span 11;
	}

	/* Una casilla junto a un campo se alinea con el control, no con la etiqueta. */
	.grid > :global([data-align='end']) {
		align-self: end;
		padding-block: var(--space-3);
	}

	.grid > :global([data-actions]) {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-2);
	}

	@media (max-width: 43.75rem) {
		.grid > :global([data-span='2']),
		.grid > :global([data-span='3']),
		.grid > :global([data-span='4']) {
			grid-column: span 6;
		}

		.grid > :global([data-span='5']),
		.grid > :global([data-span='6']),
		.grid > :global([data-span='7']),
		.grid > :global([data-span='8']),
		.grid > :global([data-span='9']),
		.grid > :global([data-span='10']),
		.grid > :global([data-span='11']) {
			grid-column: span 12;
		}

		/* Un desplegable es un campo medio (UX-19): en móvil ocupa todo el ancho para no cortar la opción. */
		.grid > :global([data-span]:has(select)) {
			grid-column: span 12;
		}

		/* La casilla que acompaña a un campo ocupa todo el ancho en móvil. */
		.grid > :global([data-align='end'][data-span]) {
			grid-column: span 12;
		}
	}
</style>
