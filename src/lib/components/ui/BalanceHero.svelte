<script lang="ts">
	// Saldo protagonista del panel (RD-FR-08, RD-FR-10, UX-21): tarjeta de cristal con la cifra grande. El importe llega ya
	// formateado: no se recalcula dinero aquí. La cifra no se parte en líneas (`nowrap`, cifras tabulares, espacio duro entre
	// cifra y símbolo si lo trae el texto) y reduce su tamaño con `clamp()` antes de desbordar, desde 320 px.
	import type { Snippet } from 'svelte';
	import type { HelpContent } from '$lib/shared/help';
	import FieldHelp from './FieldHelp.svelte';

	interface Props {
		/** Id para enlazar la región con su título. */
		id?: string;
		label: string;
		/** Saldo principal, ya formateado (p. ej. «1.234,56 créditos»). */
		amount: string;
		/** Equivalente o explicación bajo la cifra, ya formateado. */
		secondary?: string;
		/** Cifras secundarias (`StatCard`) en una rejilla bajo el saldo. */
		stats?: Snippet;
		help?: HelpContent | undefined;
	}

	let { id = 'saldo', label, amount, secondary = '', stats, help }: Props = $props();
</script>

<section class="hero" data-surface="glass" aria-labelledby="{id}-label">
	<h2 id="{id}-label" class="label">{label}</h2>
	<p class="amount">{amount}</p>
	{#if secondary !== ''}<p class="secondary">{secondary}</p>{/if}
	{#if stats !== undefined}<div class="stats">{@render stats()}</div>{/if}
	{#if help !== undefined}
		<div class="card-help"><FieldHelp {id} subject={label} {help} /></div>
	{/if}
</section>

<style>
	.hero {
		container-type: inline-size;
		padding: var(--space-6);
		border: 1px solid var(--glass-border);
		border-radius: var(--radius-xl);
		background: var(--pill-bg);
		backdrop-filter: blur(var(--blur-card)) saturate(var(--material-saturate));
		-webkit-backdrop-filter: blur(var(--blur-card)) saturate(var(--material-saturate));
		box-shadow: var(--shadow-raised);
		font-family: var(--font-ui);
	}

	.label {
		margin: 0 0 var(--space-1);
		font-size: var(--font-size-sm);
		color: var(--text-secondary);
	}

	.amount {
		margin: 0;
		/* 2,125 rem en pantallas estrechas y 2,5 rem en anchas; baja con el ancho de la tarjeta para saldos de 7–8 cifras. */
		font-size: clamp(1.5rem, 11cqi, 2.5rem);
		line-height: 1.1;
		font-weight: var(--font-weight-title);
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
		color: var(--color-text-primary);
	}

	.secondary {
		margin: var(--space-2) 0 0;
		font-size: var(--font-size-md);
		color: var(--text-muted);
	}

	.stats {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(8.5rem, 1fr));
		gap: var(--space-4);
		margin-block-start: var(--space-5);
	}

	@media (max-width: 43.75rem) {
		.hero {
			padding: var(--space-5);
		}
	}

	/* Sin soporte de `backdrop-filter` o con transparencia reducida, la tarjeta es opaca. */
	@supports not (backdrop-filter: blur(1px)) {
		.hero {
			background: var(--surface-solid-card);
		}
	}

	@media (prefers-reduced-transparency: reduce) {
		.hero {
			background: var(--surface-solid-card);
			backdrop-filter: none;
			-webkit-backdrop-filter: none;
		}
	}

	/* El «?» abajo a la derecha, sin ensanchar la tarjeta: su zona táctil entra en el relleno. */
	.card-help {
		display: flex;
		justify-content: flex-end;
		margin-block: auto calc(-1 * var(--space-3));
		margin-inline-end: calc(-1 * var(--space-3));
	}

	.card-help > :global(.field-help) {
		margin: 0;
	}
</style>
