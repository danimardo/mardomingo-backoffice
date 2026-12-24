<!-- @promovido-de data/Chip.svelte -->
<script lang="ts">
	// Etiqueta de estado (RD-FR-12): bloqueada, activa, exige reaceptación, regalo… El tono nunca va solo en el color:
	// el texto del `children` dice el estado (§16.10).
	import type { Snippet } from 'svelte';

	interface Props {
		tone?: 'neutral' | 'ok' | 'warn' | 'bad' | 'muted';
		children: Snippet;
	}

	let { tone = 'neutral', children }: Props = $props();
</script>

<span class="chip {tone}">{@render children()}</span>

<style>
	.chip {
		display: inline-block;
		padding: 2px var(--space-3);
		border-radius: var(--radius-pill);
		border: 1px solid var(--border-default);
		/* Base opaca: el chip puede ir directamente sobre el fondo ambiental. */
		background:
			linear-gradient(var(--surface-selected), var(--surface-selected)), var(--surface-solid-card);
		color: var(--text-interactive);
		font-family: var(--font-ui);
		font-size: var(--font-size-sm);
		white-space: nowrap;
	}

	.ok {
		background: var(--color-success-soft);
		color: var(--text-success);
		border-color: transparent;
	}

	.warn {
		background: var(--color-warning-soft);
		color: var(--text-warning);
		border-color: var(--border-warning);
	}

	.bad {
		background: var(--color-danger-soft);
		color: var(--text-danger);
		border-color: transparent;
	}

	.muted {
		background: var(--surface-sunken);
		color: var(--text-secondary);
	}

	/* En pantallas estrechas un texto largo de otro idioma se parte en vez de ensanchar la página (spec 007, SC-004). */
	@media (max-width: 40rem) {
		.chip {
			max-width: 100%;
			white-space: normal;
		}
	}

	@media (forced-colors: active) {
		.chip {
			border-color: CanvasText;
		}
	}
</style>
