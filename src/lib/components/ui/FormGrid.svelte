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
	}
</style>
